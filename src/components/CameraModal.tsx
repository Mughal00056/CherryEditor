import React, { useEffect, useRef, useState } from 'react';
import { Camera, Circle, Square, X } from 'lucide-react';
import { MediaAsset } from '../types/editor';
import { uid } from '../utils/sampleMedia';
import { saveMediaAssetToDB } from '../utils/storage';

interface CameraModalProps {
  onClose: () => void;
  onCaptured: (asset: MediaAsset) => void;
}

export const CameraModal: React.FC<CameraModalProps> = ({
  onClose,
  onCaptured,
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let active = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user' }, audio: true })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(() => {
        setError('Camera permission denied or no camera available on this device.');
      });

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [recording]);

  const snapPhoto = async () => {
    const vid = videoRef.current;
    if (!vid) return;
    const canvas = document.createElement('canvas');
    canvas.width = vid.videoWidth || 720;
    canvas.height = vid.videoHeight || 1280;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const asset: MediaAsset = {
        id: uid('cam_photo'),
        name: `Camera_Snap_${Date.now().toString().slice(-4)}.jpg`,
        type: 'image',
        src: url,
        thumbnailUrl: url,
        duration: 4,
        width: canvas.width,
        height: canvas.height,
      };
      await saveMediaAssetToDB(asset, blob);
      onCaptured(asset);
    }, 'image/jpeg', 0.92);
  };

  const toggleRecord = () => {
    if (!streamRef.current) return;
    if (!recording) {
      chunksRef.current = [];
      const rec = new MediaRecorder(streamRef.current);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const asset: MediaAsset = {
          id: uid('cam_vid'),
          name: `Camera_Clip_${Date.now().toString().slice(-4)}.webm`,
          type: 'video',
          src: url,
          thumbnailUrl: '',
          duration: Math.max(1, elapsed),
        };
        await saveMediaAssetToDB(asset, blob);
        onCaptured(asset);
      };
      setElapsed(0);
      rec.start();
      setRecording(true);
    } else {
      recorderRef.current?.stop();
      setRecording(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] rounded-3xl bg-[#101018] border border-white/15 overflow-hidden flex flex-col">
        <div className="px-4 py-3 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#FF2E5B]" />
            <span className="text-sm font-semibold text-white">Camera Capture</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative aspect-[3/4] bg-black flex items-center justify-center">
          {error ? (
            <p className="text-xs text-slate-400 text-center px-6">{error}</p>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          )}
          {recording && (
            <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#FF1744] text-white text-xs font-mono tabular-nums">
              REC 00:{String(elapsed).padStart(2, '0')}
            </div>
          )}
        </div>

        <div className="p-4 flex items-center justify-around">
          <button
            type="button"
            disabled={!!error || recording}
            onClick={snapPhoto}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
          >
            Take Photo
          </button>
          <button
            type="button"
            disabled={!!error}
            onClick={toggleRecord}
            className={`w-14 h-14 rounded-full border-4 border-white flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
              recording ? 'bg-[#FF1744]' : 'bg-white/20'
            }`}
            aria-label={recording ? 'Stop recording' : 'Start recording'}
          >
            {recording ? (
              <Square className="w-5 h-5 text-white fill-white" />
            ) : (
              <Circle className="w-8 h-8 text-[#FF1744] fill-[#FF1744]" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
