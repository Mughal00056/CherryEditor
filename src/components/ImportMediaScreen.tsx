import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Music,
  Plus,
  Upload,
  Video,
} from 'lucide-react';
import { AspectRatio, MediaAsset } from '../types/editor';
import { extractWaveformFromSrc, formatTimecode } from '../utils/audioSynth';
import { uid } from '../utils/sampleMedia';
import { saveMediaAssetToDB } from '../utils/storage';

interface ImportMediaScreenProps {
  mediaAssets: MediaAsset[];
  initialRatio?: AspectRatio;
  onBack: () => void;
  onAddUserAssets: (assets: MediaAsset[]) => void;
  onImportSelected: (selected: MediaAsset[], aspectRatio: AspectRatio) => void;
}

export const ImportMediaScreen: React.FC<ImportMediaScreenProps> = ({
  mediaAssets,
  initialRatio = '9:16',
  onBack,
  onAddUserAssets,
  onImportSelected,
}) => {
  const [tab, setTab] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([
    mediaAssets[0]?.id || '',
  ].filter(Boolean));
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(initialRatio);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = mediaAssets.filter((m) =>
    tab === 'all' ? true : m.type === tab
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsProcessing(true);
    const created: MediaAsset[] = [];

    for (const file of Array.from(files)) {
      const url = URL.createObjectURL(file);
      const id = uid('user_media');

      if (file.type.startsWith('video/')) {
        const meta = await new Promise<{ duration: number; thumb: string; w: number; h: number }>((resolve) => {
          const vid = document.createElement('video');
          vid.preload = 'metadata';
          vid.muted = true;
          vid.playsInline = true;
          vid.onloadeddata = () => {
            vid.currentTime = Math.min(0.5, (vid.duration || 1) * 0.1);
          };
          vid.onseeked = () => {
            const c = document.createElement('canvas');
            c.width = 320;
            c.height = Math.round((320 * (vid.videoHeight || 720)) / Math.max(1, vid.videoWidth || 1280));
            const ctx = c.getContext('2d');
            if (ctx) ctx.drawImage(vid, 0, 0, c.width, c.height);
            resolve({
              duration: vid.duration || 5,
              thumb: c.toDataURL('image/jpeg', 0.75),
              w: vid.videoWidth || 1280,
              h: vid.videoHeight || 720,
            });
          };
          vid.onerror = () => resolve({ duration: 5, thumb: '', w: 1280, h: 720 });
          vid.src = url;
        });

        const asset: MediaAsset = {
          id,
          name: file.name,
          type: 'video',
          src: url,
          thumbnailUrl: meta.thumb,
          duration: Number(meta.duration.toFixed(2)),
          width: meta.w,
          height: meta.h,
        };
        created.push(asset);
        await saveMediaAssetToDB(asset, file);
      } else if (file.type.startsWith('audio/')) {
        const info = await extractWaveformFromSrc(url, 64);
        const asset: MediaAsset = {
          id,
          name: file.name,
          type: 'audio',
          src: url,
          thumbnailUrl: '',
          duration: Number(info.duration.toFixed(2)),
          waveform: info.waveform,
        };
        created.push(asset);
        await saveMediaAssetToDB(asset, file);
      } else if (file.type.startsWith('image/')) {
        const asset: MediaAsset = {
          id,
          name: file.name,
          type: 'image',
          src: url,
          thumbnailUrl: url,
          duration: 4,
        };
        created.push(asset);
        await saveMediaAssetToDB(asset, file);
      }
    }

    if (created.length > 0) {
      onAddUserAssets(created);
      setSelectedIds((prev) => [...prev, ...created.map((c) => c.id)]);
    }
    setIsProcessing(false);
    e.target.value = '';
  };

  const selectedAssets = mediaAssets.filter((m) => selectedIds.includes(m.id));

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D]">
      {/* Header */}
      <header className="px-3 pt-3 pb-2 flex items-center justify-between border-b border-white/8 shrink-0">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-display text-base font-semibold text-white">
            Import Media
          </h1>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Project Aspect Ratio"
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value as AspectRatio)}
            className="bg-[#161622] border border-white/12 text-xs font-medium text-white rounded-xl px-2.5 py-2 outline-none cursor-pointer"
          >
            <option value="9:16">9:16</option>
            <option value="16:9">16:9</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
          </select>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Device</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,image/*,audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </header>

      {/* Filter Tabs */}
      <div className="px-4 py-2.5 grid grid-cols-4 gap-1.5 border-b border-white/6 shrink-0">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'video', label: 'Video' },
            { id: 'image', label: 'Photo' },
            { id: 'audio', label: 'Audio' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              tab === t.id
                ? 'text-white bg-white/12 border border-white/15'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Media Grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {isProcessing && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#FF1744]/15 border border-[#FF1744]/30 text-xs text-white">
            Importing media into workspace...
          </div>
        )}

        <div className="grid grid-cols-3 gap-2">
          {/* Upload Tile */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="aspect-square rounded-xl border border-dashed border-white/25 bg-[#12121B] hover:border-[#FF1744] flex flex-col items-center justify-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <Plus className="w-6 h-6 text-[#FF2E5B]" />
            <span className="text-[11px] font-medium">Add File</span>
          </button>

          {filtered.map((item) => {
            const selIdx = selectedIds.indexOf(item.id);
            const isSelected = selIdx !== -1;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleSelect(item.id)}
                className={`relative aspect-square rounded-xl overflow-hidden border transition-all text-left cursor-pointer ${
                  isSelected
                    ? 'border-[#FF1744] ring-2 ring-[#FF1744]/50'
                    : 'border-white/10 hover:border-white/25'
                }`}
              >
                {item.type === 'audio' ? (
                  <div className="w-full h-full bg-gradient-to-br from-[#0F2421] to-[#0A131A] p-2.5 flex flex-col justify-between">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                      <Music className="w-4 h-4" />
                    </div>
                    <p className="text-[11px] font-medium text-slate-200 line-clamp-2 leading-tight">
                      {item.name}
                    </p>
                  </div>
                ) : (
                  <>
                    <img
                      src={item.thumbnailUrl || item.src}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25" />
                  </>
                )}

                {item.type === 'video' && (
                  <div className="absolute top-1.5 left-1.5 text-white/90">
                    <Video className="w-3.5 h-3.5" />
                  </div>
                )}

                {/* Selection Circle */}
                <div
                  className={`absolute top-1.5 right-1.5 w-6 h-6 rounded-full border flex items-center justify-center text-[11px] font-bold transition-colors ${
                    isSelected
                      ? 'bg-[#FF1744] border-white text-white'
                      : 'bg-black/45 border-white/60 text-transparent'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : null}
                </div>

                {/* Duration */}
                <span className="absolute bottom-1.5 right-2 text-[10px] font-medium text-white tabular-nums drop-shadow">
                  {formatTimecode(item.duration)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Import Bar */}
      <div className="p-4 pt-2 border-t border-white/8 bg-[#08080D] shrink-0">
        <button
          type="button"
          disabled={selectedAssets.length === 0}
          onClick={() => onImportSelected(selectedAssets, aspectRatio)}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] disabled:opacity-40 text-white font-semibold text-sm flex items-center justify-center shadow-lg shadow-[#FF1744]/25 cursor-pointer"
        >
          Import ({selectedAssets.length})
        </button>
      </div>
    </div>
  );
};
