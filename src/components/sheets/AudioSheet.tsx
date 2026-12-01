import React, { useRef, useState } from 'react';
import { Mic, Music, Square, Upload, Volume2 } from 'lucide-react';
import { AudioClip, MediaAsset } from '../../types/editor';
import { extractWaveformFromSrc, formatTimecode } from '../../utils/audioSynth';
import { createAudioClipFromAsset, uid } from '../../utils/sampleMedia';

interface AudioSheetProps {
  currentTime: number;
  audioAssets: MediaAsset[];
  selectedAudio: AudioClip | null;
  onAddAudioClip: (clip: AudioClip) => void;
  onUpdateSelectedAudio: (clip: AudioClip) => void;
  onClose: () => void;
}

export const AudioSheet: React.FC<AudioSheetProps> = ({
  currentTime,
  audioAssets,
  selectedAudio,
  onAddAudioClip,
  onUpdateSelectedAudio,
  onClose,
}) => {
  const [recording, setRecording] = useState(false);
  const [recError, setRecError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const info = await extractWaveformFromSrc(url, 64);
    const asset: MediaAsset = {
      id: uid('aud'),
      name: file.name,
      type: 'audio',
      src: url,
      thumbnailUrl: '',
      duration: info.duration,
      waveform: info.waveform,
    };
    onAddAudioClip({
      ...createAudioClipFromAsset(asset, currentTime),
      beatMarkers: info.beatMarkers,
    });
    onClose();
  };

  const toggleVoiceover = async () => {
    setRecError(null);
    if (!recording) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        chunksRef.current = [];
        const rec = new MediaRecorder(stream);
        recorderRef.current = rec;
        const startAt = currentTime;

        rec.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunksRef.current.push(ev.data);
        };
        rec.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(blob);
          const info = await extractWaveformFromSrc(url, 48);
          onAddAudioClip({
            id: uid('vo'),
            assetId: uid('vo_asset'),
            name: 'Voiceover.webm',
            src: url,
            startTime: startAt,
            duration: Math.max(1, info.duration || 3),
            sourceDuration: Math.max(1, info.duration || 3),
            trimStart: 0,
            volume: 100,
            fadeIn: 0.1,
            fadeOut: 0.1,
            muted: false,
            waveform: info.waveform,
            beatMarkers: info.beatMarkers,
          });
          onClose();
        };

        rec.start();
        setRecording(true);
      } catch {
        setRecError('Microphone access denied or unavailable.');
      }
    } else {
      recorderRef.current?.stop();
      setRecording(false);
    }
  };

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5 max-h-[60vh] flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Audio & Voiceover</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* Selected Audio Controls */}
      {selectedAudio && (
        <div className="p-3 rounded-2xl bg-[#161622] border border-emerald-500/30 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400 truncate">
              {selectedAudio.name}
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateSelectedAudio({
                  ...selectedAudio,
                  muted: !selectedAudio.muted,
                })
              }
              className="text-[11px] px-2.5 py-1 rounded-lg bg-white/10 text-white cursor-pointer"
            >
              {selectedAudio.muted ? 'Unmute' : 'Mute'}
            </button>
          </div>
          <div className="flex items-center gap-3">
            <Volume2 className="w-4 h-4 text-slate-300 shrink-0" />
            <input
              type="range"
              min={0}
              max={100}
              value={selectedAudio.volume}
              onChange={(e) =>
                onUpdateSelectedAudio({
                  ...selectedAudio,
                  volume: Number(e.target.value),
                })
              }
              className="cherry-slider flex-1"
            />
            <span className="text-xs font-mono tabular-nums text-white w-9 text-right">
              {selectedAudio.volume}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <label className="flex items-center justify-between bg-black/25 px-2.5 py-1.5 rounded-lg">
              <span className="text-slate-300">Fade In</span>
              <input
                type="number"
                min={0}
                max={3}
                step={0.1}
                value={selectedAudio.fadeIn}
                onChange={(e) =>
                  onUpdateSelectedAudio({
                    ...selectedAudio,
                    fadeIn: Number(e.target.value),
                  })
                }
                className="w-12 bg-transparent text-right text-white outline-none"
              />
            </label>
            <label className="flex items-center justify-between bg-black/25 px-2.5 py-1.5 rounded-lg">
              <span className="text-slate-300">Fade Out</span>
              <input
                type="number"
                min={0}
                max={3}
                step={0.1}
                value={selectedAudio.fadeOut}
                onChange={(e) =>
                  onUpdateSelectedAudio({
                    ...selectedAudio,
                    fadeOut: Number(e.target.value),
                  })
                }
                className="w-12 bg-transparent text-right text-white outline-none"
              />
            </label>
          </div>
        </div>
      )}

      {/* Action Buttons: Import + Voiceover */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="h-11 rounded-xl bg-[#171724] hover:bg-[#1F1F2E] border border-white/10 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <Upload className="w-4 h-4 text-[#FF2E5B]" />
          <span>Import Music</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          onChange={handleUploadAudio}
          className="hidden"
        />

        <button
          type="button"
          onClick={toggleVoiceover}
          className={`h-11 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer ${
            recording
              ? 'bg-[#FF1744] border-white text-white animate-pulse'
              : 'bg-[#171724] hover:bg-[#1F1F2E] border-white/10 text-white'
          }`}
        >
          {recording ? <Square className="w-4 h-4 fill-white" /> : <Mic className="w-4 h-4 text-emerald-400" />}
          <span>{recording ? 'Stop Recording' : 'Record Voiceover'}</span>
        </button>
      </div>

      {recError && <p className="text-xs text-rose-400">{recError}</p>}

      {/* Built-in Beat Library */}
      <div className="flex-1 overflow-y-auto space-y-2">
        <p className="text-[11px] font-medium text-slate-400">Built-in Cherry Beats</p>
        {audioAssets.map((a) => (
          <div
            key={a.id}
            className="p-2.5 rounded-xl bg-[#161622] border border-white/8 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <Music className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">{a.name}</p>
                <p className="text-[10px] text-slate-400 tabular-nums">
                  {formatTimecode(a.duration)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onAddAudioClip(createAudioClipFromAsset(a, currentTime));
                onClose();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FF1744] text-xs font-semibold text-white shrink-0 cursor-pointer"
            >
              Use
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
