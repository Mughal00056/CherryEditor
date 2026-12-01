import React, { useRef, useState } from 'react';
import {
  Box,
  Image as ImageIcon,
  Layers,
  Move,
  Music,
  PenTool,
  Shapes,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { MediaAsset, ShapeType } from '../../types/editor';
import { formatTimecode } from '../../utils/audioSynth';

interface AddLayerSheetProps {
  mediaAssets: MediaAsset[];
  onSelectMedia: (asset: MediaAsset) => void;
  onUploadFile: (file: File) => void;
  onSelectShape: (shape: ShapeType) => void;
  onOpenText: () => void;
  onOpenDraw: () => void;
  onOpenEffects: () => void;
  onAddNullCamera: () => void;
  onClose: () => void;
}

const SHAPES: { type: ShapeType; label: string }[] = [
  { type: 'circle', label: 'Circle' },
  { type: 'rect', label: 'Rectangle' },
  { type: 'star', label: 'Star' },
  { type: 'heart', label: 'Heart' },
  { type: 'triangle', label: 'Triangle' },
  { type: 'arrow', label: 'Arrow' },
];

export const AddLayerSheet: React.FC<AddLayerSheetProps> = ({
  mediaAssets,
  onSelectMedia,
  onUploadFile,
  onSelectShape,
  onOpenText,
  onOpenDraw,
  onOpenEffects,
  onAddNullCamera,
  onClose,
}) => {
  const [tab, setTab] = useState<'Media' | 'Audio' | 'Shape' | 'Element'>('Media');
  const fileRef = useRef<HTMLInputElement>(null);

  const visualMedia = mediaAssets.filter((m) => m.type !== 'audio');
  const audioMedia = mediaAssets.filter((m) => m.type === 'audio');

  return (
    <div className="bg-[#121520] border-t border-white/12 rounded-t-3xl flex overflow-hidden h-[290px] shrink-0">
      {/* Left Main Panel */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top 4 Tabs matching Screenshot 2 */}
        <div className="px-3 pt-2.5 pb-2 grid grid-cols-4 gap-1 border-b border-white/8 shrink-0">
          {(
            [
              { id: 'Media', icon: <ImageIcon className="w-4 h-4" /> },
              { id: 'Audio', icon: <Music className="w-4 h-4" /> },
              { id: 'Shape', icon: <Shapes className="w-4 h-4" /> },
              { id: 'Element', icon: <Sparkles className="w-4 h-4" /> },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 rounded-xl flex flex-col items-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-[#00E676]' : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.icon}
                <span>{t.id}</span>
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-2.5">
          {tab === 'Media' && (
            <div className="flex gap-2 h-full">
              {/* Left Mini Strip (Upload / All) */}
              <div className="w-16 shrink-0 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="h-20 rounded-xl bg-[#1E2233] hover:bg-[#262B40] flex flex-col items-center justify-center gap-1 text-slate-200 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#00E676]" />
                  <span className="text-[10px] font-medium">Upload</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="h-20 rounded-xl bg-[#1E2233] hover:bg-[#262B40] flex flex-col items-center justify-center gap-1 text-slate-300 cursor-pointer"
                >
                  <Box className="w-4 h-4" />
                  <span className="text-[10px] font-medium">Close</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="video/*,image/*,audio/*"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onUploadFile(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              {/* Media Grid */}
              <div className="flex-1 grid grid-cols-3 gap-1.5 overflow-y-auto content-start">
                {visualMedia.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelectMedia(m);
                      onClose();
                    }}
                    className="relative aspect-square rounded-xl overflow-hidden border border-white/10 hover:border-[#00E676] cursor-pointer"
                  >
                    <img
                      src={m.thumbnailUrl || m.src}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-1 right-1 px-1 rounded bg-black/70 text-[9px] text-white tabular-nums">
                      {formatTimecode(m.duration)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'Audio' && (
            <div className="space-y-1.5">
              {audioMedia.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => {
                    onSelectMedia(a);
                    onClose();
                  }}
                  className="w-full p-2.5 rounded-xl bg-[#1C2030] hover:bg-[#252A40] flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="text-xs font-medium text-white truncate">{a.name}</span>
                  <span className="text-[11px] text-[#00E676] font-mono tabular-nums">
                    + Add
                  </span>
                </button>
              ))}
            </div>
          )}

          {tab === 'Shape' && (
            <div className="grid grid-cols-3 gap-2">
              {SHAPES.map((s) => (
                <button
                  key={s.type}
                  type="button"
                  onClick={() => {
                    onSelectShape(s.type);
                    onClose();
                  }}
                  className="py-4 rounded-xl bg-[#1C2030] hover:bg-[#252A40] border border-white/10 hover:border-[#00E676] flex flex-col items-center gap-2 cursor-pointer"
                >
                  <div
                    className="w-7 h-7 bg-[#F5C938]"
                    style={{
                      borderRadius: s.type === 'circle' ? '9999px' : '4px',
                    }}
                  />
                  <span className="text-xs font-medium text-white">{s.label}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'Element' && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onOpenEffects();
                }}
                className="p-3 rounded-xl bg-[#1C2030] hover:bg-[#252A40] border border-white/10 text-left space-y-1 cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#00E676]">Adjustment Layer</p>
                <p className="text-[10px] text-slate-400">Apply GPU shader FX across clips</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddNullCamera();
                  onClose();
                }}
                className="p-3 rounded-xl bg-[#1C2030] hover:bg-[#252A40] border border-white/10 text-left space-y-1 cursor-pointer"
              >
                <p className="text-xs font-semibold text-white">Motion Rig / Null</p>
                <p className="text-[10px] text-slate-400">Add animated glow ring element</p>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Vertical Tool Rail matching Screenshot 2 (Text, Draw, Adjustment, Move) */}
      <div className="w-20 shrink-0 bg-[#1B222C] border-l border-white/10 flex flex-col justify-around py-2">
        <button
          type="button"
          onClick={onOpenText}
          className="flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-[#00E676] cursor-pointer"
        >
          <Type className="w-4 h-4" />
          <span className="text-[10px] font-medium">Text</span>
        </button>
        <button
          type="button"
          onClick={onOpenDraw}
          className="flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-[#00E676] cursor-pointer"
        >
          <PenTool className="w-4 h-4" />
          <span className="text-[10px] font-medium">Draw</span>
        </button>
        <button
          type="button"
          onClick={onOpenEffects}
          className="flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-[#00E676] cursor-pointer"
        >
          <Layers className="w-4 h-4" />
          <span className="text-[10px] font-medium">Adjustment</span>
        </button>
        <button
          type="button"
          onClick={() => {
            onAddNullCamera();
            onClose();
          }}
          className="flex flex-col items-center justify-center gap-1 py-2 text-slate-200 hover:text-[#00E676] cursor-pointer"
        >
          <Move className="w-4 h-4" />
          <span className="text-[10px] font-medium">Move</span>
        </button>
      </div>
    </div>
  );
};
