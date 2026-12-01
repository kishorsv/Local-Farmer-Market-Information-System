import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, RotateCcw, Check, X, Upload } from 'lucide-react';

interface CameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export default function CameraCaptureModal({
  open,
  onClose,
  onCapture,
}: CameraCaptureModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedDataUrl, setCapturedDataUrl] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(
    async (mode: 'environment' | 'user') => {
      stopStream();
      setCameraError(null);
      setStarting(true);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Live camera preview is not supported in this browser. You can still use your device camera picker below.'
        );
        setStarting(false);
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
      } catch {
        setCameraError(
          'Camera access was denied or no camera was detected. Allow camera access in your browser or use the device camera picker below.'
        );
      } finally {
        setStarting(false);
      }
    },
    [stopStream]
  );

  useEffect(() => {
    if (open && !capturedDataUrl) {
      startCamera(facingMode);
    } else if (!open) {
      stopStream();
      setCapturedDataUrl(null);
      setCameraError(null);
    }
    return () => {
      stopStream();
    };
  }, [open, facingMode, capturedDataUrl, startCamera, stopStream]);

  if (!open) return null;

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

    // Center-crop source video to 4:3 aspect ratio matching marketplace crop cards
    const srcRatio = video.videoWidth / video.videoHeight;
    const dstRatio = 4 / 3;
    let sx = 0;
    let sy = 0;
    let sw = video.videoWidth;
    let sh = video.videoHeight;

    if (srcRatio > dstRatio) {
      sw = Math.round(video.videoHeight * dstRatio);
      sx = Math.round((video.videoWidth - sw) / 2);
    } else if (srcRatio < dstRatio) {
      sh = Math.round(video.videoWidth / dstRatio);
      sy = Math.round((video.videoHeight - sh) / 2);
    }

    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetW, targetH);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    setCapturedDataUrl(dataUrl);
    stopStream();
  };

  const handleConfirmPhoto = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `crop-camera-${Date.now()}.jpg`, {
          type: 'image/jpeg',
        });
        stopStream();
        setCapturedDataUrl(null);
        onCapture(file);
        onClose();
      },
      'image/jpeg',
      0.9
    );
  };

  const handleNativeCaptureFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopStream();
    onCapture(file);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#17251D]/65 px-4 py-6"
    >
      <div className="bg-white rounded-xl border border-[#E3EAE3] max-w-xl w-full overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#E3EAE3] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Camera className="w-5 h-5 text-[#123B2A]" />
            <div>
              <h2 id="camera-modal-title" className="font-display text-base font-bold text-[#17251D]">
                Capture Produce Photo
              </h2>
              <p className="text-xs text-[#66756B]">
                Photograph vegetables, fruits, grains, or harvest crates directly.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopStream();
              onClose();
            }}
            aria-label="Close camera modal"
            className="p-1.5 rounded-lg text-[#66756B] hover:text-[#17251D] hover:bg-[#FAF9F4]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#17251D] border border-[#E3EAE3] relative flex items-center justify-center">
            {capturedDataUrl ? (
              <img
                src={capturedDataUrl}
                alt="Captured crop preview"
                className="w-full h-full object-cover"
              />
            ) : cameraError ? (
              <div className="p-6 text-center space-y-3 text-white max-w-sm">
                <Camera className="w-9 h-9 text-[#D5A84B] mx-auto" />
                <p className="text-xs sm:text-sm text-[#E8F0E8] leading-relaxed">{cameraError}</p>
                <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D5A84B] text-[#123B2A] text-xs font-semibold cursor-pointer hover:bg-[#e0b861] transition-colors">
                  <Upload className="w-4 h-4" />
                  <span>Open Device Camera / Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleNativeCaptureFallback}
                    className="sr-only"
                  />
                </label>
              </div>
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {starting && (
                  <div className="absolute inset-0 bg-[#17251D]/70 flex items-center justify-center">
                    <p className="text-xs font-medium text-white">Starting camera...</p>
                  </div>
                )}
              </>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />

          <div className="flex flex-wrap items-center justify-between gap-3">
            {capturedDataUrl ? (
              <>
                <button
                  type="button"
                  onClick={() => setCapturedDataUrl(null)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E3EAE3] text-sm font-medium text-[#17251D] hover:bg-[#FAF9F4]"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmPhoto}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors"
                >
                  <Check className="w-4 h-4" />
                  <span>Use This Photo</span>
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] text-xs font-medium text-[#17251D] hover:bg-[#FAF9F4]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Switch Camera</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E3EAE3] text-xs font-medium text-[#075B42] hover:bg-[#E8F0E8] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Device Camera App</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleNativeCaptureFallback}
                      className="sr-only"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  disabled={Boolean(cameraError) || starting}
                  onClick={handleCaptureFrame}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123B2A] text-white text-sm font-semibold hover:bg-[#075B42] transition-colors disabled:opacity-40"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Photo</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
