import React, { useState } from 'react';
import { EffectLayer, EffectType } from '../../types/editor';
import { GENERATED_IMAGES, uid } from '../../utils/sampleMedia';

interface EffectsSheetProps {
  currentTime: number;
  existingEffect: EffectLayer | null;
  onApply: (effect: EffectLayer) => void;
  onReset: () => void;
  onClose: () => void;
}

const EFFECTS_CATALOG: {
  type: EffectType;
  name: string;
  category: 'Trending' | 'Basic' | 'Glitch' | 'Blur';
  cssPreview: string;
}[] = [
  { type: 'glow', name: 'Glow', category: 'Trending', cssPreview: 'brightness-125 contrast-110 saturate-150' },
  { type: 'shake', name: 'Shake', category: 'Trending', cssPreview: 'scale-105 rotate-2' },
  { type: 'flash', name: 'Flash', category: 'Trending', cssPreview: 'brightness-150 contrast-125' },
  { type: 'rgbSplit', name: 'RGB Split', category: 'Glitch', cssPreview: 'hue-rotate-30 saturate-200' },
  { type: 'blur', name: 'Blur', category: 'Blur', cssPreview: 'blur-[2px]' },
  { type: 'neon', name: 'Neon', category: 'Trending', cssPreview: 'saturate-200 contrast-150 hue-rotate-15' },
  { type: 'dreamy', name: 'Dreamy', category: 'Blur', cssPreview: 'brightness-110 saturate-125 blur-[0.8px]' },
  { type: 'distortion', name: 'Distortion', category: 'Glitch', cssPreview: 'skew-x-3 scale-105' },
  { type: 'vhs', name: 'VHS', category: 'Basic', cssPreview: 'sepia-[.35] contrast-125 saturate-150' },
];

export const EffectsSheet: React.FC<EffectsSheetProps> = ({
  currentTime,
  existingEffect,
  onApply,
  onReset,
  onClose,
}) => {
  const [tab, setTab] = useState<'All' | 'Trending' | 'Basic' | 'Glitch' | 'Blur'>('Trending');
  const [selectedType, setSelectedType] = useState<EffectType>(
    existingEffect?.effectType || 'glow'
  );
  const [intensity, setIntensity] = useState<number>(
    existingEffect?.intensity ?? 75
  );
  const [applyToAll, setApplyToAll] = useState<boolean>(
    existingEffect?.applyToAll ?? false
  );

  const visibleEffects =
    tab === 'All' || tab === 'Trending'
      ? EFFECTS_CATALOG
      : EFFECTS_CATALOG.filter((e) => e.category === tab);

  const handleApply = () => {
    const meta = EFFECTS_CATALOG.find((e) => e.type === selectedType)!;
    onApply({
      id: existingEffect?.id || uid('fx'),
      name: `Effect - ${meta.name}`,
      category: meta.category,
      effectType: selectedType,
      startTime: existingEffect?.startTime ?? currentTime,
      duration: existingEffect?.duration ?? 4,
      intensity,
      applyToAll,
    });
    onClose();
  };

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5 max-h-[62vh] flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Effects</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* Category Tabs */}
      <div className="grid grid-cols-4 gap-1.5">
        {(['Trending', 'Basic', 'Glitch', 'Blur'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`py-1.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
              tab === t
                ? 'bg-[#FF1744] text-white'
                : 'bg-[#171724] text-slate-300 hover:text-white'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* 3x3 Visual Grid */}
      <div className="grid grid-cols-3 gap-2 overflow-y-auto pr-1">
        {visibleEffects.map((fx) => {
          const active = selectedType === fx.type;
          return (
            <button
              key={fx.type}
              type="button"
              onClick={() => setSelectedType(fx.type)}
              className="flex flex-col items-center gap-1 cursor-pointer group"
            >
              <div
                className={`relative w-full aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                  active ? 'border-[#FF1744]' : 'border-white/10 group-hover:border-white/30'
                }`}
              >
                <img
                  src={GENERATED_IMAGES.animeNeon}
                  alt={fx.name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${fx.cssPreview}`}
                />
                <span
                  className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full border ${
                    active ? 'bg-[#FF1744] border-white' : 'border-white/70 bg-black/40'
                  }`}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-200">{fx.name}</span>
            </button>
          );
        })}
      </div>

      {/* Intensity & Apply to All */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-300 w-16">Intensity</span>
          <input
            type="range"
            min={5}
            max={100}
            value={intensity}
            onChange={(e) => setIntensity(Number(e.target.value))}
            className="cherry-slider flex-1"
          />
          <span className="text-xs font-mono tabular-nums text-white w-9 text-right">
            {intensity}%
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-300">Apply to all</span>
          <button
            type="button"
            onClick={() => setApplyToAll(!applyToAll)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
              applyToAll ? 'bg-[#FF1744]' : 'bg-white/20'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white transition-transform ${
                applyToAll ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Reset & Apply */}
      <div className="grid grid-cols-2 gap-2.5 pt-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            onReset();
            onClose();
          }}
          className="h-11 rounded-xl bg-[#1A1A26] hover:bg-[#242434] text-xs font-semibold text-white cursor-pointer"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="h-11 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] text-xs font-semibold text-white cursor-pointer"
        >
          Apply
        </button>
      </div>
    </div>
  );
};
