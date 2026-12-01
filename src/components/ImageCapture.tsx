import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Upload, RefreshCw, RotateCcw, Check, X, AlertTriangle, ShieldCheck } from 'lucide-react';
import { compressImageFile, type CompressedImageResult } from '../utils/imageCompression';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, addDoc } from 'firebase/firestore';

interface ImageCaptureProps {
  onImageReady: (result: CompressedImageResult) => void;
  label?: string;
  helperText?: string;
  maxDimension?: number;
  quality?: number;
  saveToFirestore?: boolean;
  collectionName?: string;
}

export default function ImageCapture({
  onImageReady,
  label = 'Capture or Upload Crop Image',
  helperText = 'Photograph crop leaves, soil, or produce for AI diagnostics and direct listing.',
  maxDimension = 1280,
  quality = 0.82,
  saveToFirestore = false,
  collectionName = 'captures',
}: ImageCaptureProps) {
  const [activeTab, setActiveTab] = useState<'upload' | 'camera'>('upload');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [preview, setPreview] = useState<CompressedImageResult | null>(null);
  const [savingStatus, setSavingStatus] = useState<string | null>(null);

  // Camera states
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [startingCamera, setStartingCamera] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCameraStream = useCallback(
    async (mode: 'environment' | 'user') => {
      stopCameraStream();
      setCameraError(null);
      setStartingCamera(true);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera preview is not supported in this browser. Please use the file upload or device camera picker below.'
        );
        setStartingCamera(false);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch (err) {
        setCameraError(
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Please allow camera access in your browser settings.'
            : 'Camera access unavailable or not supported on this device.'
        );
      } finally {
        setStartingCamera(false);
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    if (activeTab === 'camera' && !preview) {
      startCameraStream(facingMode);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [activeTab, facingMode, preview, startCameraStream, stopCameraStream]);

  const processAndSetFile = async (rawFile: File) => {
    if (!rawFile.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file (JPG, PNG, WEBP).');
      return;
    }
    if (rawFile.size > 15 * 1024 * 1024) {
      setErrorMsg('Image size exceeds 15MB limit. Please choose a smaller file.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);
    try {
      const compressed = await compressImageFile(rawFile, { maxDimension, quality });
      setPreview(compressed);
      onImageReady(compressed);

      if (saveToFirestore) {
        const uid = auth.currentUser?.uid;
        if (uid) {
          setSavingStatus('Saving reference to Firebase…');
          const colPath = `users/${uid}/${collectionName}`;
          try {
            await addDoc(collection(db, 'users', uid, collectionName), {
              uid,
              mimeType: compressed.mimeType,
              originalBytes: compressed.originalBytes,
              compressedBytes: compressed.compressedBytes,
              createdAt: new Date().toISOString(),
            });
            setSavingStatus('Saved securely to Firestore');
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, colPath);
          }
        }
      }
    } catch {
      setErrorMsg('Failed to process and compress image file.');
    } finally {
      setLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processAndSetFile(file);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processAndSetFile(file);
    }
  };

  const handleCaptureFrame = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0 || video.videoHeight === 0) return;

    const targetW = Math.min(1280, video.videoWidth);
    const targetH = Math.round((targetW * 3) / 4);
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, targetW, targetH);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        const capturedFile = new File([blob], `camera-capture-${Date.now()}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
        stopCameraStream();
        await processAndSetFile(capturedFile);
      },
      'image/jpeg',
      quality
    );
  };

  const handleReset = () => {
    setPreview(null);
    setSavingStatus(null);
    setErrorMsg(null);
    if (activeTab === 'camera') {
      startCameraStream(facingMode);
    }
  };

  return (
    <div className="rounded-2xl bg-[#102B20] border border-[#8CE6B4]/20 p-5 sm:p-6 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.6)] space-y-5 text-[#F4F8F5]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-lg font-bold text-[#F4F8F5]">{label}</h3>
          <p className="text-xs text-[#B6C8BD] mt-0.5">{helperText}</p>
        </div>

        {!preview && (
          <div className="inline-flex rounded-xl bg-[#071A13] p-1 border border-[#8CE6B4]/16 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'upload'
                  ? 'bg-[#42D392] text-[#071A13] font-semibold'
                  : 'text-[#B6C8BD] hover:text-[#F4F8F5]'
              }`}
            >
              Upload / Drag
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('camera')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTab === 'camera'
                  ? 'bg-[#42D392] text-[#071A13] font-semibold'
                  : 'text-[#B6C8BD] hover:text-[#F4F8F5]'
              }`}
            >
              Live Camera
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-950/40 border border-red-500/30 p-3.5 flex items-start gap-3 text-xs text-red-200">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <div className="flex-1">{errorMsg}</div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-red-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Preview State */}
      {preview ? (
        <div className="space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#071A13] border border-[#8CE6B4]/28">
            <img
              src={`data:${preview.mimeType};base64,${preview.base64}`}
              alt="Uploaded or captured crop preview"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#071A13]/80 backdrop-blur-md border border-white/10 text-[11px] font-mono text-[#8CE6B4]">
              {(preview.compressedBytes / 1024).toFixed(1)} KB (Compressed from {(preview.originalBytes / 1024).toFixed(1)} KB)
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#B6C8BD] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#42D392]" />
              <span>{savingStatus || 'Image compressed & ready for AI analysis'}</span>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#071A13] border border-[#8CE6B4]/25 text-xs font-display font-semibold text-[#F4F8F5] hover:bg-[#143528] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#42D392]" />
              <span>Capture Another Photo</span>
            </button>
          </div>
        </div>
      ) : activeTab === 'upload' ? (
        /* Drag & Drop Upload Zone */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
            isDragging
              ? 'border-[#42D392] bg-[#42D392]/10'
              : 'border-[#8CE6B4]/25 bg-[#071A13]/60 hover:border-[#42D392]/50'
          }`}
        >
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileSelect}
            className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
          />
          <div className="max-w-sm mx-auto space-y-3 pointer-events-none">
            <div className="w-12 h-12 rounded-2xl bg-[#102B20] border border-[#8CE6B4]/30 flex items-center justify-center mx-auto text-[#42D392]">
              {loading ? <RefreshCw className="w-6 h-6 animate-spin" /> : <Upload className="w-6 h-6" />}
            </div>
            <div>
              <p className="font-display text-sm font-semibold text-[#F4F8F5]">
                Drag and drop your crop photo here, or <span className="text-[#42D392] underline">browse files</span>
              </p>
              <p className="text-xs text-[#B6C8BD] mt-1">Supports JPG, PNG, WEBP up to 15MB</p>
            </div>
          </div>
        </div>
      ) : (
        /* Live Camera Capture Zone */
        <div className="space-y-4">
          <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden bg-[#071A13] border border-[#8CE6B4]/28 flex items-center justify-center">
            {cameraError ? (
              <div className="p-6 text-center space-y-3 max-w-sm">
                <AlertTriangle className="w-8 h-8 text-[#D7B878] mx-auto" />
                <p className="text-xs text-[#B6C8BD] leading-relaxed">{cameraError}</p>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#42D392] text-[#071A13] text-xs font-semibold cursor-pointer hover:bg-[#8CE6B4]">
                  <Upload className="w-4 h-4" />
                  <span>Use Device Camera Picker</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleFileSelect}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : (
              <>
                <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                {startingCamera && (
                  <div className="absolute inset-0 bg-[#071A13]/80 flex items-center justify-center text-xs text-[#8CE6B4]">
                    Starting camera stream…
                  </div>
                )}
              </>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#071A13] border border-[#8CE6B4]/20 text-xs font-medium text-[#F4F8F5] hover:bg-[#102B20]"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#8CE6B4]" />
              <span>Switch Camera</span>
            </button>

            <button
              type="button"
              disabled={Boolean(cameraError) || startingCamera || !cameraActive}
              onClick={handleCaptureFrame}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#42D392] text-[#071A13] text-xs font-display font-bold hover:bg-[#8CE6B4] transition-colors disabled:opacity-40 shadow-[0_10px_25px_-8px_rgba(66,211,146,0.4)]"
            >
              <Camera className="w-4 h-4" />
              <span>Capture Photo Now</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
