import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mic, Send, Sparkles, Square } from 'lucide-react';
import { motion } from 'motion/react';
import { getAuthToken } from '../services/api';
import { SUPPORTED_LANGUAGES, useLanguage } from '../context/LanguageContext';

interface MiniChatMsg {
  role: 'user' | 'assistant';
  content: string;
  provenance?: string[];
}

const EXAMPLE_PROMPTS = [
  {
    lang: 'en' as const,
    label: 'Best Mandi (EN)',
    text: 'Where should I sell 15 quintals of Tomato from Mysuru today for highest net return?',
  },
  {
    lang: 'kn' as const,
    label: 'ಕನ್ನಡ ಸಲಹೆ (KN)',
    text: 'ಮೈಸೂರಿನಿಂದ 15 ಕ್ವಿಂಟಾಲ್ ಟೊಮೆಟೊ ಇಂದು ಯಾವ ಮಂಡಿಯಲ್ಲಿ ಮಾರಾಟ ಮಾಡಿದರೆ ಹೆಚ್ಚು ನಿವ್ವಳ ಲಾಭ?',
  },
  {
    lang: 'en' as const,
    label: 'Weather Risk (EN)',
    text: 'What are the current Mysuru weather conditions and crop protection steps for Onion?',
  },
];

export default function LandingKrishiAiSection() {
  const { language, setLanguage } = useLanguage();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const [messages, setMessages] = useState<MiniChatMsg[]>([
    {
      role: 'assistant',
      content:
        'Namaskara. Ask me to compare Mysuru & Karnataka mandis by net return, explain recent price movements, or review weather risks for your harvest in English, Kannada, Hindi, Tamil, or Telugu.',
      provenance: ['KRISHI Market Brain Tools Connected'],
    },
  ]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const cancelActiveStream = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    setStreamStatus('');
  };

  const askKrishiAi = async (promptOverride?: string, langOverride?: typeof language) => {
    const query = (promptOverride ?? input).trim();
    if (!query || sending) return;

    const activeLang = langOverride ?? language;
    if (langOverride) {
      setLanguage(langOverride);
    }

    const updatedHistory: MiniChatMsg[] = [...messages, { role: 'user', content: query }];
    setMessages([...updatedHistory, { role: 'assistant', content: '' }]);
    setInput('');
    setSending(true);
    setStreamStatus('Connecting to KRISHI AI...');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = getAuthToken();
      const res = await fetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          messages: updatedHistory.map((m) => ({ role: m.role, content: m.content })),
          language: activeLang,
          model: 'gemini-4-hydrogen',
          district: 'Mysuru',
          sessionKey: 'landing_preview',
        }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errPayload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || 'KRISHI AI stream unavailable.');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accText = '';
      let provenance: string[] | undefined;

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
            provenance?: string[];
            error?: string;
          };
          if (evt.type === 'status' && evt.status) {
            setStreamStatus(evt.status);
          } else if (evt.type === 'chunk' && evt.text) {
            setStreamStatus('');
            accText += evt.text;
            const snapshot = accText;
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = { role: 'assistant', content: snapshot, provenance };
              return copy;
            });
          } else if (evt.type === 'done') {
            provenance = evt.provenance;
            const snapshot = accText;
            setMessages((prev) => {
              const copy = [...prev];
              copy[copy.length - 1] = { role: 'assistant', content: snapshot, provenance };
              return copy;
            });
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'KRISHI AI stream error.');
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        setMessages((prev) => {
          const copy = [...prev];
          const last = copy[copy.length - 1];
          if (last && last.role === 'assistant' && !last.content) {
            copy[copy.length - 1] = { role: 'assistant', content: 'Response cancelled.' };
          }
          return copy;
        });
      } else {
        const msg =
          err instanceof Error
            ? err.message
            : 'KRISHI AI could not reach the assistant service right now.';
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = { role: 'assistant', content: msg };
          return copy;
        });
      }
    } finally {
      abortRef.current = null;
      setSending(false);
      setStreamStatus('');
    }
  };

  return (
    <section
      id="krishi-ai-preview"
      className="py-24 lg:py-32 bg-[#071A13] border-b border-[#8CE6B4]/12"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Editorial Narrative & Voice Bridge */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5 space-y-6"
        >
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#42D392]">
            Multilingual Agricultural Assistant
          </p>
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F4F8F5] leading-[1.08]">
            Your Farm Has Questions. KRISHI AI Has Insights.
          </h2>
          <p className="text-base text-[#B6C8BD] leading-relaxed">
            Grounded directly in our Market Brain, Mandi Optimizer, and Weather Intelligence tools.
            Speak or type naturally in Kannada, English, Hindi, Tamil, or Telugu without navigating
            complex spreadsheets.
          </p>

          {/* Language Switcher Row */}
          <div className="space-y-2.5 pt-1">
            <p className="text-[11px] font-mono uppercase tracking-wider text-[#8CE6B4]">
              Active Conversation Language
            </p>
            <div className="flex flex-wrap gap-2">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    language === lang.code
                      ? 'bg-[#42D392] text-[#071A13] font-semibold'
                      : 'bg-[#102B20] text-[#B6C8BD] border border-[#8CE6B4]/16 hover:border-[#42D392]/45 hover:text-[#F4F8F5]'
                  }`}
                >
                  {lang.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Interaction Bridge Card */}
          <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/16 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#42D392]/15 border border-[#42D392]/35 text-[#42D392] shrink-0">
                <Mic className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display text-sm font-semibold text-[#F4F8F5]">
                  Live Voice & Field Dictation
                </p>
                <div className="flex items-center gap-1 mt-1.5 h-3.5" aria-hidden="true">
                  {[0.1, 0.25, 0.4, 0.2, 0.5, 0.3, 0.15, 0.45, 0.25].map((delay, idx) => (
                    <span
                      key={idx}
                      style={{ animationDelay: `${delay}s` }}
                      className="ks-voice-bar w-[3px] h-full rounded-full bg-[#42D392]/80"
                    />
                  ))}
                  <span className="text-[11px] text-[#B6C8BD] ml-2">Kannada & English ready</span>
                </div>
              </div>
            </div>
            <Link
              to="/krishi-ai"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#071A13] border border-[#42D392]/35 text-xs font-display font-semibold text-[#42D392] hover:bg-[#42D392] hover:text-[#071A13] transition-colors shrink-0"
            >
              <span>Voice Studio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </motion.div>

        {/* Right Interactive Live Chat Preview */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.65, delay: 0.08 }}
          className="lg:col-span-7"
        >
          <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/20 shadow-[0_28px_70px_-24px_rgba(0,0,0,0.75)] overflow-hidden flex flex-col">
            {/* Chat Header */}
            <div className="px-5 py-4 bg-[#0B2118] border-b border-white/8 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#42D392]/15 text-[#42D392]">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <p className="font-display text-sm font-semibold text-[#F4F8F5]">
                    KRISHI AI Assistant
                  </p>
                  <p className="text-[11px] text-[#B6C8BD]">
                    Tool-grounded on live Market Brain & Weather services
                  </p>
                </div>
              </div>
              <Link
                to="/krishi-ai"
                className="text-xs font-medium text-[#8CE6B4] hover:text-[#42D392] transition-colors whitespace-nowrap"
              >
                Full Workspace →
              </Link>
            </div>

            {/* Suggested Prompt Chips (Interactive Actions) */}
            <div className="px-5 py-3 bg-[#071A13]/60 border-b border-white/6 flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  disabled={sending}
                  onClick={() => void askKrishiAi(item.text, item.lang)}
                  className="text-left px-3 py-1.5 rounded-lg bg-[#0B2118] border border-[#8CE6B4]/18 hover:border-[#42D392]/55 text-xs text-[#F4F8F5]/90 hover:text-[#42D392] transition-colors disabled:opacity-50"
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Message Thread */}
            <div className="p-5 space-y-4 min-h-[260px] max-h-[340px] overflow-y-auto">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#42D392] text-[#071A13] font-medium rounded-br-sm'
                        : 'bg-[#071A13] text-[#F4F8F5] border border-[#8CE6B4]/15 rounded-bl-sm'
                    }`}
                  >
                    <p className="whitespace-pre-line">{msg.content}</p>
                    {msg.provenance && msg.provenance.length > 0 && (
                      <p className="mt-2 pt-2 border-t border-white/10 text-[11px] font-mono text-[#8CE6B4]/85">
                        Source: {msg.provenance.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              ))}

              {sending && streamStatus && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-sm px-4 py-2.5 bg-[#071A13] border border-[#8CE6B4]/15 text-xs text-[#8CE6B4]">
                    {streamStatus}
                  </div>
                </div>
              )}
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askKrishiAi();
              }}
              className="p-4 bg-[#0B2118] border-t border-white/8 flex items-center gap-2.5"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'kn'
                    ? 'ನಿಮ್ಮ ಬೆಳೆ ಅಥವಾ ಮಂಡಿ ಪ್ರಶ್ನೆ ಕೇಳಿ...'
                    : 'Ask about crop prices, mandi net returns, or weather risks...'
                }
                aria-label="Ask KRISHI AI a question"
                className="flex-1 rounded-xl bg-[#071A13] border border-[#8CE6B4]/20 px-4 py-2.5 text-sm text-[#F4F8F5] placeholder:text-[#B6C8BD]/55 focus:outline-none focus:border-[#42D392]"
              />
              {sending ? (
                <button
                  type="button"
                  onClick={cancelActiveStream}
                  aria-label="Stop KRISHI AI response"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 text-sm font-display font-semibold hover:bg-amber-500/30 transition-colors shrink-0"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message to KRISHI AI"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#42D392] text-[#071A13] text-sm font-display font-semibold hover:bg-[#8CE6B4] transition-colors disabled:opacity-45 shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Ask</span>
                </button>
              )}
            </form>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
