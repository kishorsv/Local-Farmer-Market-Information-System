import { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  Film,
  Globe,
  ImageIcon,
  MapPin,
  MessageSquareText,
  Mic,
  MicOff,
  Music,
  PhoneCall,
  PhoneOff,
  Send,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { api, extractApiError, getAuthToken } from '../services/api';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { saveConversationTurnToFirestore } from '../lib/firebase';
import { compressImageFile } from '../utils/imageCompression';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  modelUsed?: string;
  provenance?: string[];
  sources?: Array<{ title: string; uri: string }>;
  places?: Array<{ title: string; uri: string }>;
}

const CHAT_MODELS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Default · Free)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Fast)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Complex · Paid Key)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deep · Paid Key)' },
];

function float32ToInt16Base64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64Pcm24kToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export default function KrishiAiStudioPage() {
  const { language, setLanguage, t } = useLanguage();
  const { firebaseUid } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'copilot' | 'live' | 'studio'>('copilot');

  // Copilot Chat state
  const [selectedModel, setSelectedModel] = useState('gemini-4-hydrogen');
  const [groundingMode, setGroundingMode] = useState<'tools' | 'search' | 'maps'>('tools');
  const [district, setDistrict] = useState('Mysuru');
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState('');
  const [sessionKey] = useState(() => {
    const saved = window.sessionStorage.getItem('krishi_ai_session_key');
    if (saved) return saved;
    const fresh = `krishi_${Date.now().toString(36)}`;
    window.sessionStorage.setItem('krishi_ai_session_key', fresh);
    return fresh;
  });
  const [historyPage, setHistoryPage] = useState(1);
  const [historyHasMore, setHistoryHasMore] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const streamAbortRef = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      content:
        'Namaskara! I am KRISHI AI. Ask me to compare Mysuru & Karnataka mandis by Net Return, inspect historical price trends, check live weather risks, search government agri-schemes, or locate nearby cold storages.',
      modelUsed: 'gemini-4-hydrogen',
      provenance: ['KRISHI Market Brain Tools Ready'],
    },
  ]);

  // Dictation (gemini-3.5-transcribe)
  const [isRecordingDictation, setIsRecordingDictation] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const dictationChunksRef = useRef<Blob[]>([]);

  // Live Voice (gemini-3.8-live via /ws/live)
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveStatus, setLiveStatus] = useState('Idle · Press Start Live Voice to speak with KRISHI AI');
  const [liveTranscripts, setLiveTranscripts] = useState<Array<{ who: 'you' | 'ai'; text: string }>>([]);
  const liveWsRef = useRef<WebSocket | null>(null);
  const liveStreamRef = useRef<MediaStream | null>(null);
  const liveAudioCtxRef = useRef<AudioContext | null>(null);
  const liveOutCtxRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);

  // Multimodal Media Studio + Async Crop Photo Analysis Queue
  const [imagePrompt, setImagePrompt] = useState(
    'Editorial agricultural infographic illustration of fresh Mysuru heirloom tomatoes and ragi harvests at sunrise, clean warm lighting'
  );
  const [imageAspect, setImageAspect] = useState('16:9');
  const [refImageBase64, setRefImageBase64] = useState<string>('');
  const [refImageMime, setRefImageMime] = useState<string>('');
  const [refCompressionNote, setRefCompressionNote] = useState<string>('');
  const [generatedImage, setGeneratedImage] = useState<string>('');
  const [imageLoading, setImageLoading] = useState(false);
  const [analysisJobStatus, setAnalysisJobStatus] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<string>('');

  const [videoPrompt, setVideoPrompt] = useState(
    'Slow cinematic drone sweep over green terraced Mysuru farmland at golden sunrise with morning mist'
  );
  const [videoAspect, setVideoAspect] = useState<'16:9' | '9:16'>('16:9');
  const [generatedVideo, setGeneratedVideo] = useState<string>('');
  const [videoLoading, setVideoLoading] = useState(false);

  const [musicPrompt, setMusicPrompt] = useState(
    'Uplifting acoustic Kannada folk-inspired morning farm radio theme with bamboo flute and gentle tabla rhythm, instrumental'
  );
  const [musicMode, setMusicMode] = useState<'clip' | 'pro'>('clip');
  const [generatedAudio, setGeneratedAudio] = useState<string>('');
  const [musicLoading, setMusicLoading] = useState(false);
  const [studioNotice, setStudioNotice] = useState('');

  // Load initial paginated conversation history if present
  useEffect(() => {
    let active = true;
    api
      .get<{
        items: Array<{
          role: 'user' | 'assistant';
          content: string;
          modelUsed?: string;
          provenance?: string[];
        }>;
        pagination: { hasMore: boolean };
      }>('/ai/conversations', { params: { sessionKey, page: 1, limit: 12 } })
      .then((res) => {
        if (!active) return;
        if (res.data.items.length > 0) {
          setMessages(res.data.items);
        }
        setHistoryHasMore(Boolean(res.data.pagination?.hasMore));
      })
      .catch(() => {
        // Fresh session
      });

    return () => {
      active = false;
      streamAbortRef.current?.abort();
      stopLiveVoice();
    };
  }, [sessionKey]);

  const loadOlderHistory = async () => {
    if (loadingHistory || !historyHasMore) return;
    setLoadingHistory(true);
    try {
      const nextPage = historyPage + 1;
      const res = await api.get<{
        items: ChatMessage[];
        pagination: { hasMore: boolean };
      }>('/ai/conversations', { params: { sessionKey, page: nextPage, limit: 12 } });
      if (res.data.items.length > 0) {
        setMessages((prev) => [...res.data.items, ...prev]);
        setHistoryPage(nextPage);
      }
      setHistoryHasMore(Boolean(res.data.pagination?.hasMore));
    } catch {
      // Ignore transient error
    } finally {
      setLoadingHistory(false);
    }
  };

  const cancelCopilotStream = () => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    setSending(false);
    setStreamStatus('');
  };

  const sendCopilotMessage = async (overrideText?: string) => {
    const query = (overrideText ?? inputText).trim();
    if (!query || sending) return;

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: query }];
    setMessages(nextMessages);
    setInputText('');
    setSending(true);

    try {
      if (groundingMode === 'search') {
        const res = await api.post<{
          answer: string;
          modelUsed: string;
          sources: Array<{ title: string; uri: string }>;
        }>('/ai/search', { query, language });
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.data.answer,
            modelUsed: res.data.modelUsed,
            provenance: ['Google Search Grounding (Live Web)'],
            sources: res.data.sources,
          },
        ]);
      } else if (groundingMode === 'maps') {
        const res = await api.post<{
          answer: string;
          modelUsed: string;
          places: Array<{ title: string; uri: string }>;
        }>('/ai/maps-grounding', {
          query,
          latitude: 12.2958,
          longitude: 76.6394,
          language,
        });
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: res.data.answer,
            modelUsed: res.data.modelUsed,
            provenance: ['Google Maps Grounding (Mysuru Coordinates)'],
            places: res.data.places,
          },
        ]);
      } else {
        // Real SSE streaming with AbortController cancellation
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: '', modelUsed: selectedModel },
        ]);
        setStreamStatus('Connecting to KRISHI AI tools...');
        const controller = new AbortController();
        streamAbortRef.current = controller;

        const token = getAuthToken();
        const res = await fetch('/api/ai/chat/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
            language,
            model: selectedModel,
            district,
            sessionKey,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errPayload?.error || 'Could not reach KRISHI AI streaming service.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accReply = '';
        let finalModel = selectedModel;
        let finalProvenance: string[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEv of events) {
            const line = rawEv.trim();
            if (!line.startsWith('data:')) continue;
            const evt = JSON.parse(line.slice(5).trim()) as {
              type?: string;
              status?: string;
              text?: string;
              modelUsed?: string;
              provenance?: string[];
              error?: string;
            };
            if (evt.type === 'status' && evt.status) {
              setStreamStatus(evt.status);
            } else if (evt.type === 'chunk' && evt.text) {
              setStreamStatus('');
              accReply += evt.text;
              const snap = accReply;
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  role: 'assistant',
                  content: snap,
                  modelUsed: finalModel,
                  provenance: finalProvenance.length ? finalProvenance : undefined,
                };
                return copy;
              });
            } else if (evt.type === 'done') {
              finalModel = evt.modelUsed || selectedModel;
              finalProvenance = evt.provenance || [];
              const snap = accReply;
              setMessages((prev) => {
                const copy = [...prev];
                copy[copy.length - 1] = {
                  role: 'assistant',
                  content: snap,
                  modelUsed: finalModel,
                  provenance: finalProvenance,
                };
                return copy;
              });
            } else if (evt.type === 'error') {
              throw new Error(evt.error || 'KRISHI AI streaming error.');
            }
          }
        }

        if (firebaseUid && accReply) {
          void saveConversationTurnToFirestore({
            language,
            modelUsed: finalModel,
            question: query,
            answer: accReply,
          }).catch(() => {});
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last && last.role === 'assistant' && !last.content) {
            copy[copy.length - 1] = {
              role: 'assistant',
              content: 'Response generation stopped.',
              provenance: ['Cancelled by user'],
            };
          }
          return copy;
        });
      } else {
        const msg = extractApiError(err, 'Could not reach KRISHI AI right now.');
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last && last.role === 'assistant' && !last.content) {
            copy[copy.length - 1] = { role: 'assistant', content: msg, provenance: ['Service Notice'] };
            return copy;
          }
          return [...prev, { role: 'assistant', content: msg, provenance: ['Service Notice'] }];
        });
      }
    } finally {
      streamAbortRef.current = null;
      setSending(false);
      setStreamStatus('');
    }
  };

  // Dictation using gemini-3.5-transcribe
  const toggleDictation = async () => {
    if (isRecordingDictation) {
      mediaRecorderRef.current?.stop();
      setIsRecordingDictation(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      dictationChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) dictationChunksRef.current.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(dictationChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1] || '';
          if (!base64) return;
          try {
            showToast('Transcribing audio with Gemini 3.5 Transcribe...', 'info');
            const res = await api.post<{ transcript: string }>('/ai/transcribe', {
              audioBase64: base64,
              mimeType: blob.type || 'audio/webm',
              language,
            });
            if (res.data.transcript) {
              setInputText((prev) => (prev ? `${prev} ${res.data.transcript}` : res.data.transcript));
              showToast('Voice transcribed into prompt box.', 'success');
            }
          } catch (err) {
            showToast(extractApiError(err, 'Audio transcription failed.'), 'error');
          }
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecordingDictation(true);
    } catch {
      showToast('Microphone permission is required for voice dictation.', 'error');
    }
  };

  // Real-Time Live Voice Conversation (gemini-3.8-live via /ws/live)
  const startLiveVoice = async () => {
    if (liveConnected) return;
    setLiveStatus('Connecting to Gemini 3.8 Live voice channel...');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { sampleRate: 16000, channelCount: 1, echoCancellation: true, noiseSuppression: true },
      });
      liveStreamRef.current = stream;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(
        `${proto}//${window.location.host}/ws/live?lang=${encodeURIComponent(language)}&district=${encodeURIComponent(district)}`
      );
      liveWsRef.current = ws;

      const outCtx = new AudioContext({ sampleRate: 24000 });
      liveOutCtxRef.current = outCtx;
      nextPlayTimeRef.current = outCtx.currentTime;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            data?: string;
            text?: string;
            error?: string;
          };
          if (msg.type === 'ready') {
            setLiveConnected(true);
            setLiveStatus('Live · Speak naturally in your chosen language');
          } else if (msg.type === 'audio' && msg.data && liveOutCtxRef.current) {
            const floatData = base64Pcm24kToFloat32(msg.data);
            const buf = liveOutCtxRef.current.createBuffer(1, floatData.length, 24000);
            buf.getChannelData(0).set(floatData);
            const src = liveOutCtxRef.current.createBufferSource();
            src.buffer = buf;
            src.connect(liveOutCtxRef.current.destination);
            const startAt = Math.max(liveOutCtxRef.current.currentTime, nextPlayTimeRef.current);
            src.start(startAt);
            nextPlayTimeRef.current = startAt + buf.duration;
          } else if (msg.type === 'interrupted' && liveOutCtxRef.current) {
            nextPlayTimeRef.current = liveOutCtxRef.current.currentTime;
          } else if (msg.type === 'input_transcript' && msg.text) {
            setLiveTranscripts((prev) => [...prev.slice(-12), { who: 'you', text: msg.text! }]);
          } else if (msg.type === 'output_transcript' && msg.text) {
            setLiveTranscripts((prev) => [...prev.slice(-12), { who: 'ai', text: msg.text! }]);
          } else if (msg.type === 'error') {
            setLiveStatus(`Notice: ${msg.error || 'Live session interrupted.'}`);
            stopLiveVoice();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onopen = () => {
        const inCtx = new AudioContext({ sampleRate: 16000 });
        liveAudioCtxRef.current = inCtx;
        const source = inCtx.createMediaStreamSource(stream);
        const processor = inCtx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const pcm = e.inputBuffer.getChannelData(0);
          ws.send(JSON.stringify({ type: 'audio', data: float32ToInt16Base64(pcm) }));
        };
        source.connect(processor);
        processor.connect(inCtx.destination);
      };

      ws.onclose = () => {
        setLiveConnected(false);
        setLiveStatus('Disconnected · Ready for next live voice call');
      };
    } catch {
      setLiveStatus('Microphone access denied or unavailable.');
      stopLiveVoice();
    }
  };

  function stopLiveVoice() {
    try {
      liveWsRef.current?.close();
    } catch {}
    liveWsRef.current = null;
    try {
      liveStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    } catch {}
    liveStreamRef.current = null;
    try {
      void liveAudioCtxRef.current?.close();
    } catch {}
    liveAudioCtxRef.current = null;
    try {
      void liveOutCtxRef.current?.close();
    } catch {}
    liveOutCtxRef.current = null;
    setLiveConnected(false);
  }

  const handleUploadReferenceImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxDimension: 1024, quality: 0.78 });
      setRefImageBase64(compressed.base64);
      setRefImageMime(compressed.mimeType);
      const origKb = Math.max(1, Math.round(compressed.originalBytes / 1024));
      const compKb = Math.max(1, Math.round(compressed.compressedBytes / 1024));
      setRefCompressionNote(`${compKb} KB (compressed from ${origKb} KB)`);
    } catch {
      showToast('Could not read selected image file.', 'error');
    }
  };

  // Non-blocking background queue analysis for crop photos (returns 202 + polls status)
  const handleAnalyzeCropPhotoAsync = async () => {
    if (!refImageBase64) {
      setStudioNotice('Upload a crop or produce photo first to run background AI grading analysis.');
      return;
    }
    setStudioNotice('');
    setAnalysisResult('');
    setAnalysisJobStatus('Queued in background worker...');
    try {
      const enq = await api.post<{ job: { id: string; status: string } }>('/ai/jobs', {
        type: 'crop_image_analysis',
        imageBase64: refImageBase64,
        mimeType: refImageMime || 'image/webp',
        language,
        district,
      });
      const jobId = enq.data.job.id;
      setAnalysisJobStatus(`Job ${jobId} running asynchronously...`);

      for (let attempt = 0; attempt < 30; attempt++) {
        await new Promise((r) => setTimeout(r, 1200));
        const poll = await api.get<{
          job: {
            status: 'queued' | 'running' | 'completed' | 'failed';
            result?: { analysis?: string };
            error?: string;
            runMs?: number | null;
          };
        }>(`/ai/jobs/${jobId}`);
        const job = poll.data.job;
        if (job.status === 'completed') {
          setAnalysisResult(job.result?.analysis || 'Crop inspection complete.');
          setAnalysisJobStatus(`Completed in ${job.runMs ?? 0} ms (non-blocking worker).`);
          return;
        }
        if (job.status === 'failed') {
          setStudioNotice(job.error || 'Background crop analysis failed.');
          setAnalysisJobStatus('');
          return;
        }
      }
      setAnalysisJobStatus('Job is still running in the background; check again shortly.');
    } catch (err) {
      setStudioNotice(extractApiError(err, 'Could not enqueue background crop analysis.'));
      setAnalysisJobStatus('');
    }
  };

  const handleGenerateImage = async () => {
    setImageLoading(true);
    setStudioNotice('');
    try {
      const res = await api.post<{ imageBase64: string; mimeType: string }>('/ai/image', {
        prompt: imagePrompt,
        aspectRatio: imageAspect,
        referenceImageBase64: refImageBase64 || undefined,
        referenceMimeType: refImageMime || undefined,
      });
      setGeneratedImage(`data:${res.data.mimeType};base64,${res.data.imageBase64}`);
    } catch (err) {
      setStudioNotice(extractApiError(err));
    } finally {
      setImageLoading(false);
    }
  };

  const handleGenerateVideo = async () => {
    setVideoLoading(true);
    setStudioNotice('');
    try {
      const res = await api.post<{ videoBase64: string; mimeType: string }>('/ai/video', {
        prompt: videoPrompt,
        aspectRatio: videoAspect,
        imageBase64: refImageBase64 || undefined,
        imageMimeType: refImageMime || undefined,
      });
      setGeneratedVideo(`data:${res.data.mimeType};base64,${res.data.videoBase64}`);
    } catch (err) {
      setStudioNotice(extractApiError(err));
    } finally {
      setVideoLoading(false);
    }
  };

  const handleGenerateMusic = async () => {
    setMusicLoading(true);
    setStudioNotice('');
    try {
      const res = await api.post<{ audioBase64: string; mimeType: string }>('/ai/music', {
        prompt: musicPrompt,
        mode: musicMode,
      });
      setGeneratedAudio(`data:${res.data.mimeType};base64,${res.data.audioBase64}`);
    } catch (err) {
      setStudioNotice(extractApiError(err));
    } finally {
      setMusicLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#071A13] text-white">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header & Mode Switch */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#8CE6B4]/16">
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
              PILLAR E · MULTILINGUAL KRISHI AI COPILOT & MULTIMODAL STUDIO
            </p>
            <h1 className="font-display text-3xl font-bold text-white tracking-tight mt-1">
              KRISHI AI Command Copilot
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'copilot' as const, label: 'Chat, Search & Maps Grounding', icon: MessageSquareText },
              { id: 'live' as const, label: 'Live Voice (Gemini 3.8 Live)', icon: PhoneCall },
              { id: 'studio' as const, label: 'Agri Image, Video & Music', icon: Sparkles },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[#42D392] text-[#071A13]'
                      : 'bg-[#102B20] text-emerald-100/80 border border-emerald-500/25 hover:border-emerald-400'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Language & District Context Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#102B20] border border-[#8CE6B4]/16 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono uppercase text-emerald-100/60">Language:</span>
            {SUPPORTED_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                  language === l.code
                    ? 'bg-[#42D392] text-[#071A13]'
                    : 'bg-[#071A13] text-emerald-100/80 border border-[#8CE6B4]/16'
                }`}
              >
                {l.nativeLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-emerald-100/60">Focus District:</span>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="rounded-lg bg-[#071A13] border border-emerald-500/30 px-2.5 py-1 text-xs text-white"
            >
              {['Mysuru', 'Mandya', 'Nanjangud', 'Chamarajanagar', 'Hassan', 'Bengaluru'].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* TAB 1: MULTILINGUAL COPILOT + SEARCH & MAPS GROUNDING */}
        {activeTab === 'copilot' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-[#8CE6B4] mb-1.5">
                    Intelligence Mode
                  </label>
                  <div className="space-y-2">
                    {[
                      {
                        id: 'tools' as const,
                        label: 'KRISHI Tool-Calling Copilot',
                        desc: 'Queries live Weather, Mandi Optimizer, and Market Brain directly.',
                        icon: Sparkles,
                      },
                      {
                        id: 'search' as const,
                        label: 'Google Search Grounding',
                        desc: 'Searches live MSP announcements, PM-KISAN & agri-news with citations.',
                        icon: Globe,
                      },
                      {
                        id: 'maps' as const,
                        label: 'Google Maps Grounding',
                        desc: 'Finds nearby APMCs, cold storages & agri-centers around Mysuru.',
                        icon: MapPin,
                      },
                    ].map((mode) => {
                      const Icon = mode.icon;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => setGroundingMode(mode.id)}
                          className={`w-full text-left rounded-xl p-3 border transition-colors ${
                            groundingMode === mode.id
                              ? 'bg-[#42D392]/15 border-emerald-400'
                              : 'bg-[#071A13] border-[#8CE6B4]/16 hover:border-emerald-500/40'
                          }`}
                        >
                          <p className="text-sm font-semibold text-white inline-flex items-center gap-1.5">
                            <Icon className="w-4 h-4 text-[#8CE6B4]" />
                            <span>{mode.label}</span>
                          </p>
                          <p className="text-xs text-emerald-100/65 mt-0.5">{mode.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {groundingMode === 'tools' && (
                  <div>
                    <label className="block text-xs font-mono uppercase text-emerald-100/60 mb-1.5">
                      Gemini Model
                    </label>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full rounded-lg bg-[#071A13] border border-emerald-500/30 px-3 py-2 text-xs text-white"
                    >
                      {CHAT_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="pt-2 border-t border-emerald-500/15 space-y-2">
                  <p className="text-[11px] font-mono uppercase text-emerald-100/60">Quick Farmer Prompts</p>
                  {[
                    t.sampleAsk,
                    `Check live weather risks in ${district} for harvesting Banana this week.`,
                    'Compare 14-day price trend for Onion and Ragi across Mysuru and Bengaluru.',
                    'Find cold storage facilities and APMC yards near Mysuru Bandipalya.',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendCopilotMessage(prompt)}
                      className="w-full text-left text-xs text-emerald-100/80 hover:text-white rounded-lg bg-[#071A13] border border-emerald-500/15 hover:border-emerald-400/50 px-3 py-2 transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-8 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 flex flex-col h-[620px]">
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {historyHasMore && (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      disabled={loadingHistory}
                      onClick={() => void loadOlderHistory()}
                      className="px-3 py-1.5 rounded-lg bg-[#071A13] border border-[#8CE6B4]/25 text-xs text-[#8CE6B4] hover:border-[#42D392] disabled:opacity-50"
                    >
                      {loadingHistory ? 'Loading earlier messages...' : 'Load Earlier Conversation History'}
                    </button>
                  </div>
                )}
                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        m.role === 'user'
                          ? 'bg-[#42D392] text-[#071A13] font-medium'
                          : 'bg-[#071A13] border border-[#8CE6B4]/16 text-emerald-50'
                      }`}
                    >
                      {m.content}

                      {m.sources && m.sources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#8CE6B4]/16 space-y-1">
                          <p className="text-[11px] font-mono uppercase text-[#8CE6B4]">
                            Verified Web Sources
                          </p>
                          {m.sources.map((s) => (
                            <a
                              key={s.uri}
                              href={s.uri}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 text-xs text-emerald-300 hover:underline"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              <span className="truncate">{s.title}</span>
                            </a>
                          ))}
                        </div>
                      )}

                      {m.places && m.places.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#8CE6B4]/16 space-y-1">
                          <p className="text-[11px] font-mono uppercase text-[#8CE6B4]">
                            Google Maps Places
                          </p>
                          {m.places.map((p, idx) => (
                            <a
                              key={`${p.title}-${idx}`}
                              href={p.uri || 'https://maps.google.com'}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center gap-1.5 text-xs text-emerald-300 hover:underline"
                            >
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span>{p.title}</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>

                    {m.role === 'assistant' && m.provenance && m.provenance.length > 0 && (
                      <p className="text-[11px] font-mono text-emerald-100/55 mt-1 px-1">
                        {m.modelUsed ? `${m.modelUsed} · ` : ''}
                        {m.provenance.join(' · ')}
                      </p>
                    )}
                  </div>
                ))}
                {sending && (
                  <p className="text-xs font-mono text-[#8CE6B4]">
                    {streamStatus || 'KRISHI AI is streaming agricultural advice...'}
                  </p>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendCopilotMessage();
                }}
                className="p-4 border-t border-[#8CE6B4]/16 flex items-center gap-2"
              >
                <button
                  type="button"
                  onClick={toggleDictation}
                  title="Dictate voice prompt (Gemini 3.5 Transcribe)"
                  className={`p-2.5 rounded-lg border transition-colors shrink-0 ${
                    isRecordingDictation
                      ? 'bg-red-500/20 border-red-400 text-red-200'
                      : 'bg-[#071A13] border-emerald-500/30 text-emerald-200 hover:border-emerald-400'
                  }`}
                >
                  {isRecordingDictation ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Ask about mandi net returns, weather harvest timing, or crop prices..."
                  className="flex-1 rounded-lg bg-[#071A13] border border-emerald-500/30 px-3.5 py-2.5 text-sm text-white placeholder:text-emerald-100/40 focus:outline-none focus:border-emerald-400"
                />
                {sending && groundingMode === 'tools' ? (
                  <button
                    type="button"
                    onClick={cancelCopilotStream}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-500/20 border border-amber-400/50 text-amber-200 text-sm font-bold hover:bg-amber-500/30 transition-colors"
                  >
                    <Square className="w-4 h-4" />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={sending || !inputText.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#42D392] text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>Send</span>
                  </button>
                )}
              </form>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE VOICE CONVERSATION (GEMINI 3.8 LIVE) */}
        {activeTab === 'live' && (
          <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[#8CE6B4]">
                  REAL-TIME LOW-LATENCY VOICE BRIDGE · GEMINI 3.8 LIVE
                </p>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  Hands-Free Multilingual Farmer Voice Advisor
                </h2>
                <p className="text-sm text-emerald-100/75 mt-1">{liveStatus}</p>
              </div>

              {liveConnected ? (
                <button
                  type="button"
                  onClick={stopLiveVoice}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-red-500 text-white text-sm font-bold hover:bg-red-400 transition-colors"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>End Live Voice</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void startLiveVoice()}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#42D392] text-[#071A13] text-sm font-bold hover:bg-emerald-400 transition-colors"
                >
                  <Mic className="w-4 h-4" />
                  <span>Start Live Voice ({language.toUpperCase()})</span>
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#071A13] border border-[#8CE6B4]/16 p-5 min-h-[260px] space-y-3">
              <div className="flex items-center justify-between text-xs text-emerald-100/60">
                <span>Live Bidirectional Transcript (16 kHz PCM In / 24 kHz PCM Out)</span>
                {liveConnected ? (
                  <span className="text-emerald-400 font-mono">MIC STREAM ACTIVE</span>
                ) : (
                  <span className="inline-flex items-center gap-1">
                    <MicOff className="w-3.5 h-3.5" /> Standby
                  </span>
                )}
              </div>

              {liveTranscripts.length === 0 ? (
                <p className="text-sm text-emerald-100/55 pt-6">
                  Press Start Live Voice and ask a question such as “What is the best mandi for 15
                  quintals of tomatoes from Mysuru today?”
                </p>
              ) : (
                <div className="space-y-2">
                  {liveTranscripts.map((tItem, idx) => (
                    <div
                      key={idx}
                      className={`text-sm rounded-lg px-3 py-2 ${
                        tItem.who === 'you'
                          ? 'bg-[#42D392]/15 text-emerald-100'
                          : 'bg-[#102B20] text-cyan-100'
                      }`}
                    >
                      <span className="font-mono text-[11px] uppercase mr-2 opacity-70">
                        {tItem.who === 'you' ? 'Farmer:' : 'KRISHI AI:'}
                      </span>
                      {tItem.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: MULTIMODAL AGRI MEDIA & OUTREACH STUDIO */}
        {activeTab === 'studio' && (
          <div className="space-y-6">
            {studioNotice && (
              <div className="rounded-xl bg-amber-950/50 border border-amber-400/40 px-4 py-3 text-sm text-amber-100">
                {studioNotice}
              </div>
            )}

            <div className="rounded-xl bg-[#102B20] border border-[#8CE6B4]/16 p-4 space-y-3 text-xs text-emerald-100/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Upload className="w-4 h-4 text-[#8CE6B4]" />
                  <span>
                    Client-Compressed Crop Photo (WebP/JPEG · Async Grading, Image Editing, or Animation):{' '}
                    <strong className="text-white">
                      {refImageBase64 ? `Ready · ${refCompressionNote || 'Photo attached'}` : 'None uploaded'}
                    </strong>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleUploadReferenceImage(e)}
                    className="text-xs text-emerald-100 file:mr-3 file:px-3 file:py-1.5 file:rounded-lg file:border-0 file:bg-[#42D392] file:text-[#071A13] file:font-semibold"
                  />
                  {refImageBase64 && (
                    <button
                      type="button"
                      onClick={() => void handleAnalyzeCropPhotoAsync()}
                      className="px-3 py-1.5 rounded-lg bg-[#071A13] border border-[#42D392]/50 text-[#42D392] font-semibold hover:bg-[#42D392] hover:text-[#071A13] transition-colors"
                    >
                      Analyze Crop Photo (Async Queue)
                    </button>
                  )}
                </div>
              </div>

              {analysisJobStatus && (
                <p className="text-[11px] font-mono text-[#8CE6B4]">{analysisJobStatus}</p>
              )}
              {analysisResult && (
                <div className="rounded-xl bg-[#071A13] border border-[#42D392]/30 p-4 text-xs text-emerald-50 whitespace-pre-wrap leading-relaxed">
                  {analysisResult}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Image Create & Edit (gemini-nano-banana-2.1) */}
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>Create & Edit Visuals</span>
                  </h3>
                  <span className="text-[11px] font-mono text-[#8CE6B4]">nano-banana-2.1</span>
                </div>
                <textarea
                  rows={3}
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/25 p-3 text-xs text-white"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={imageAspect}
                    onChange={(e) => setImageAspect(e.target.value)}
                    className="rounded-lg bg-[#071A13] border border-emerald-500/25 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="16:9">16:9 Landscape</option>
                    <option value="4:3">4:3 Standard</option>
                    <option value="1:1">1:1 Square</option>
                    <option value="9:16">9:16 Vertical</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleGenerateImage()}
                    disabled={imageLoading}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#42D392] text-[#071A13] text-xs font-bold hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {imageLoading ? 'Generating...' : refImageBase64 ? 'Edit Photo' : 'Generate Image'}
                  </button>
                </div>
                {generatedImage && (
                  <img
                    src={generatedImage}
                    alt="Generated agricultural visual"
                    className="w-full rounded-xl border border-emerald-500/25 object-cover"
                  />
                )}
              </div>

              {/* Video & Image-to-Video (gemini-omni-1.2-flash) */}
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                    <Film className="w-4 h-4 text-[#8CE6B4]" />
                    <span>Agri Video & Animation</span>
                  </h3>
                  <span className="text-[11px] font-mono text-[#8CE6B4]">omni-1.2-flash</span>
                </div>
                <textarea
                  rows={3}
                  value={videoPrompt}
                  onChange={(e) => setVideoPrompt(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/25 p-3 text-xs text-white"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={videoAspect}
                    onChange={(e) => setVideoAspect(e.target.value as '16:9' | '9:16')}
                    className="rounded-lg bg-[#071A13] border border-emerald-500/25 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="16:9">16:9 Widescreen</option>
                    <option value="9:16">9:16 Mobile Reel</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleGenerateVideo()}
                    disabled={videoLoading}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#42D392] text-[#071A13] text-xs font-bold hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {videoLoading ? 'Rendering...' : refImageBase64 ? 'Animate Photo' : 'Generate Video'}
                  </button>
                </div>
                {generatedVideo && (
                  <video
                    controls
                    src={generatedVideo}
                    className="w-full rounded-xl border border-emerald-500/25"
                  />
                )}
              </div>

              {/* Agri Radio Music (Lyria 3) */}
              <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-white inline-flex items-center gap-2">
                    <Music className="w-4 h-4 text-emerald-400" />
                    <span>Farm Radio & Music</span>
                  </h3>
                  <span className="text-[11px] font-mono text-[#8CE6B4]">lyria-3</span>
                </div>
                <textarea
                  rows={3}
                  value={musicPrompt}
                  onChange={(e) => setMusicPrompt(e.target.value)}
                  className="w-full rounded-lg bg-[#071A13] border border-emerald-500/25 p-3 text-xs text-white"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={musicMode}
                    onChange={(e) => setMusicMode(e.target.value as 'clip' | 'pro')}
                    className="rounded-lg bg-[#071A13] border border-emerald-500/25 px-2.5 py-2 text-xs text-white"
                  >
                    <option value="clip">30s Clip (lyria-3-clip)</option>
                    <option value="pro">Full Track (lyria-3-pro)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleGenerateMusic()}
                    disabled={musicLoading}
                    className="flex-1 py-2 px-3 rounded-lg bg-[#42D392] text-[#071A13] text-xs font-bold hover:bg-emerald-400 disabled:opacity-60"
                  >
                    {musicLoading ? 'Composing...' : 'Generate Audio'}
                  </button>
                </div>
                {generatedAudio && <audio controls src={generatedAudio} className="w-full" />}
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
