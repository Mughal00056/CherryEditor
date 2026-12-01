import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Underline,
} from 'lucide-react';
import { TextAnimationType, TextLayer } from '../../types/editor';
import { uid } from '../../utils/sampleMedia';

interface TextSheetProps {
  currentTime: number;
  existingText: TextLayer | null;
  onApply: (layer: TextLayer) => void;
  onClose: () => void;
}

const FONTS = [
  'Poppins',
  'Plus Jakarta Sans',
  'Oswald',
  'Playfair Display',
  'Bricolage Grotesque',
  'JetBrains Mono',
];

const SWATCHES = [
  '#FFFFFF',
  '#FF1744',
  '#FF4081',
  '#E040FB',
  '#F5B82E',
  '#FFD600',
  '#00E5FF',
];

const ANIMATIONS: { id: TextAnimationType; label: string }[] = [
  { id: 'neon', label: 'Neon' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'fade', label: 'Fade' },
  { id: 'slideUp', label: 'Slide Up' },
  { id: 'glitch', label: 'Glitch' },
  { id: 'wave', label: 'Wave' },
  { id: 'none', label: 'None' },
];

export const TextSheet: React.FC<TextSheetProps> = ({
  currentTime,
  existingText,
  onApply,
  onClose,
}) => {
  const [text, setText] = useState(existingText?.text || 'Cherry Editor');
  const [fontFamily, setFontFamily] = useState(existingText?.fontFamily || 'Poppins');
  const [bold, setBold] = useState(existingText?.bold ?? true);
  const [italic, setItalic] = useState(existingText?.italic ?? false);
  const [underline, setUnderline] = useState(existingText?.underline ?? false);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>(
    existingText?.align || 'center'
  );
  const [color, setColor] = useState(existingText?.color || '#FFFFFF');
  const [animation, setAnimation] = useState<TextAnimationType>(
    existingText?.animation || 'neon'
  );
  const [outlineColor, setOutlineColor] = useState(
    existingText?.outlineColor || '#FF1744'
  );

  const handleSave = () => {
    if (!text.trim()) return;
    onApply({
      id: existingText?.id || uid('txt'),
      text: text.trim(),
      fontFamily,
      fontSize: existingText?.fontSize || 44,
      color,
      bold,
      italic,
      underline,
      align,
      animation,
      outlineColor,
      outlineWidth: 3,
      shadowBlur: animation === 'neon' ? 20 : 8,
      bgColor: 'transparent',
      startTime: existingText?.startTime ?? currentTime,
      duration: existingText?.duration ?? 4,
      transform: existingText?.transform || {
        x: 0,
        y: 0.25,
        scale: 1,
        rotation: 0,
        opacity: 1,
      },
      keyframes: existingText?.keyframes || [],
      blendMode: existingText?.blendMode || 'normal',
    });
    onClose();
  };

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3 max-h-[65vh] overflow-y-auto">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Add Text</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Enter text..."
        className="w-full px-3.5 py-2.5 rounded-xl bg-[#161622] border border-white/15 text-sm text-white outline-none focus:border-[#FF1744]"
      />

      <select
        value={fontFamily}
        onChange={(e) => setFontFamily(e.target.value)}
        className="w-full px-3 py-2 rounded-xl bg-[#161622] border border-white/12 text-xs text-white outline-none cursor-pointer"
      >
        {FONTS.map((f) => (
          <option key={f} value={f}>
            {f}
          </option>
        ))}
      </select>

      {/* Style Buttons */}
      <div className="flex items-center justify-between gap-1 bg-[#161622] p-1 rounded-xl border border-white/8">
        <button
          type="button"
          onClick={() => setBold(!bold)}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            bold ? 'bg-[#FF1744] text-white' : 'text-slate-300'
          }`}
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setItalic(!italic)}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            italic ? 'bg-[#FF1744] text-white' : 'text-slate-300'
          }`}
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setUnderline(!underline)}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            underline ? 'bg-[#FF1744] text-white' : 'text-slate-300'
          }`}
        >
          <Underline className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setAlign('left')}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            align === 'left' ? 'bg-white/20 text-white' : 'text-slate-300'
          }`}
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setAlign('center')}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            align === 'center' ? 'bg-white/20 text-white' : 'text-slate-300'
          }`}
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setAlign('right')}
          className={`flex-1 h-9 rounded-lg flex items-center justify-center cursor-pointer ${
            align === 'right' ? 'bg-white/20 text-white' : 'text-slate-300'
          }`}
        >
          <AlignRight className="w-4 h-4" />
        </button>
      </div>

      {/* Color Swatches */}
      <div className="flex items-center justify-between gap-2">
        {SWATCHES.map((sw) => (
          <button
            key={sw}
            type="button"
            onClick={() => setColor(sw)}
            className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
              color === sw ? 'border-white scale-110' : 'border-transparent'
            }`}
            style={{ backgroundColor: sw }}
            aria-label={`Color ${sw}`}
          />
        ))}
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-7 h-7 rounded-full bg-transparent border-0 cursor-pointer"
          aria-label="Custom text color"
        />
      </div>

      {/* Animation */}
      <div className="space-y-1.5">
        <label className="text-xs text-slate-300">Animation</label>
        <select
          value={animation}
          onChange={(e) => setAnimation(e.target.value as TextAnimationType)}
          className="w-full px-3 py-2 rounded-xl bg-[#161622] border border-white/12 text-xs text-white outline-none cursor-pointer"
        >
          {ANIMATIONS.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>

        {/* Aa Preset Cards matching screenshot */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          {[
            { bg: '#161622', text: '#FFFFFF', outline: '#FF1744', label: 'Aa' },
            { bg: '#2A220A', text: '#FFD600', outline: '#FF9100', label: 'Aa' },
            { bg: '#260D1E', text: '#FF4081', outline: '#FFFFFF', label: 'Aa' },
            { bg: '#0D1E2E', text: '#00E5FF', outline: '#2979FF', label: 'Aa' },
          ].map((preset, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setColor(preset.text);
                setOutlineColor(preset.outline);
              }}
              className="h-12 rounded-xl border border-white/12 flex items-center justify-center font-display font-bold text-base cursor-pointer"
              style={{
                backgroundColor: preset.bg,
                color: preset.text,
                textShadow: `0 0 10px ${preset.outline}`,
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={handleSave}
        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] text-xs font-semibold text-white cursor-pointer"
      >
        Apply
      </button>
    </div>
  );
};
