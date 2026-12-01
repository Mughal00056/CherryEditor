import React, { useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { ShapeType, StickerLayer } from '../../types/editor';
import { uid } from '../../utils/sampleMedia';

interface StickersSheetProps {
  currentTime: number;
  onAddSticker: (sticker: StickerLayer) => void;
  onClose: () => void;
}

const EMOJI_STICKERS = ['👑', '❤️', '🔥', '⭐', '🦋', '🎧', '🎮', '⚡', '✨', '💥', '🌸', '🎬'];
const SHAPES: { type: ShapeType; label: string }[] = [
  { type: 'rect', label: 'Rectangle' },
  { type: 'circle', label: 'Circle' },
  { type: 'star', label: 'Star' },
  { type: 'heart', label: 'Heart' },
  { type: 'triangle', label: 'Triangle' },
  { type: 'arrow', label: 'Arrow' },
];

export const StickersSheet: React.FC<StickersSheetProps> = ({
  currentTime,
  onAddSticker,
  onClose,
}) => {
  const [tab, setTab] = useState<'Emoji' | 'Animated' | 'Shape'>('Emoji');
  const [selectedEmoji, setSelectedEmoji] = useState('👑');
  const [selectedShape, setSelectedShape] = useState<ShapeType>('star');
  const [shapeColor, setShapeColor] = useState('#FF1744');
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUploadSticker = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    onAddSticker({
      id: uid('stk'),
      kind: 'image',
      value: url,
      color: '#FFFFFF',
      strokeColor: 'transparent',
      animated: tab === 'Animated',
      animationStyle: 'float',
      startTime: currentTime,
      duration: 4,
      transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
      keyframes: [],
      blendMode: 'normal',
    });
    onClose();
  };

  const handleAdd = () => {
    if (tab === 'Shape') {
      onAddSticker({
        id: uid('stk'),
        kind: 'shape',
        value: selectedShape,
        shapeType: selectedShape,
        color: shapeColor,
        strokeColor: '#FFFFFF',
        animated: false,
        animationStyle: 'pulse',
        startTime: currentTime,
        duration: 4,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        keyframes: [],
        blendMode: 'normal',
      });
    } else {
      onAddSticker({
        id: uid('stk'),
        kind: 'emoji',
        value: selectedEmoji,
        color: '#FFFFFF',
        strokeColor: 'transparent',
        animated: tab === 'Animated',
        animationStyle: selectedEmoji === '⭐' ? 'spin' : 'pulse',
        startTime: currentTime,
        duration: 4,
        transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        keyframes: [],
        blendMode: 'normal',
      });
    }
    onClose();
  };

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5 max-h-[60vh] flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Stickers</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {(['Emoji', 'Animated', 'Shape'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
              tab === t ? 'bg-[#FF1744] text-white' : 'bg-[#171724] text-slate-300'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {tab === 'Shape' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {SHAPES.map((s) => (
                <button
                  key={s.type}
                  type="button"
                  onClick={() => setSelectedShape(s.type)}
                  className={`py-3 px-2 rounded-xl border text-xs font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                    selectedShape === s.type
                      ? 'bg-[#FF1744]/20 border-[#FF1744] text-white'
                      : 'bg-[#161622] border-white/10 text-slate-300'
                  }`}
                >
                  <div
                    className="w-6 h-6 rounded-md"
                    style={{
                      backgroundColor: shapeColor,
                      borderRadius: s.type === 'circle' ? '9999px' : '4px',
                    }}
                  />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between px-1">
              <span className="text-xs text-slate-300">Shape Color</span>
              <input
                type="color"
                value={shapeColor}
                onChange={(e) => setShapeColor(e.target.value)}
                className="w-8 h-8 rounded-lg bg-transparent cursor-pointer"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {EMOJI_STICKERS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setSelectedEmoji(em)}
                className={`aspect-square rounded-xl border text-2xl flex items-center justify-center cursor-pointer transition-transform ${
                  selectedEmoji === em
                    ? 'bg-[#FF1744]/20 border-[#FF1744] scale-105'
                    : 'bg-[#161622] border-white/10 hover:border-white/25'
                } ${tab === 'Animated' ? 'animate-pulse' : ''}`}
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="aspect-square rounded-xl border border-dashed border-white/25 bg-[#161622] flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              aria-label="Upload custom PNG sticker"
            >
              <Plus className="w-6 h-6" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handleUploadSticker}
              className="hidden"
            />
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleAdd}
        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] text-xs font-semibold text-white cursor-pointer shrink-0"
      >
        Add
      </button>
    </div>
  );
};
