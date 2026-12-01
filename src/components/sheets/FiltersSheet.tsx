import React, { useState } from 'react';
import { FilterConfig, FilterPreset } from '../../types/editor';
import { GENERATED_IMAGES } from '../../utils/sampleMedia';

interface FiltersSheetProps {
  currentFilter: FilterConfig;
  onChangeLive: (filter: FilterConfig) => void;
  onClose: () => void;
}

const PRESETS: {
  id: FilterPreset;
  name: string;
  cat: 'Popular' | 'Cinematic' | 'Retro' | 'Anime';
  css: string;
}[] = [
  { id: 'none', name: 'Original', cat: 'Popular', css: '' },
  { id: 'cinematic', name: 'Cinematic', cat: 'Cinematic', css: 'contrast-125 saturate-110' },
  { id: 'warm', name: 'Warm', cat: 'Popular', css: 'sepia-[.25] saturate-125' },
  { id: 'cold', name: 'Cold', cat: 'Cinematic', css: 'hue-rotate-15 saturate-110 brightness-95' },
  { id: 'bw', name: 'B&W', cat: 'Retro', css: 'grayscale contrast-125' },
  { id: 'vintage', name: 'Vintage', cat: 'Retro', css: 'sepia-[.6] contrast-95' },
  { id: 'film', name: 'Film', cat: 'Retro', css: 'contrast-110 saturate-90' },
  { id: 'cyber', name: 'Cyber', cat: 'Anime', css: 'saturate-150 hue-rotate-[-15deg] contrast-125' },
  { id: 'golden', name: 'Golden', cat: 'Anime', css: 'sepia-[.35] brightness-110 saturate-150' },
];

export const FiltersSheet: React.FC<FiltersSheetProps> = ({
  currentFilter,
  onChangeLive,
  onClose,
}) => {
  const [tab, setTab] = useState<'Popular' | 'Cinematic' | 'Retro' | 'Anime'>('Popular');

  const visible =
    tab === 'Popular' ? PRESETS : PRESETS.filter((p) => p.cat === tab || p.id === 'none');

  const update = (patch: Partial<FilterConfig>) => {
    onChangeLive({ ...currentFilter, ...patch });
  };

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5 max-h-[64vh] flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Filters</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {(['Popular', 'Cinematic', 'Retro', 'Anime'] as const).map((t) => (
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

      {/* Filter thumbnails */}
      <div className="grid grid-cols-3 gap-2 overflow-y-auto">
        {visible.map((f) => {
          const active = currentFilter.preset === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => update({ preset: f.id })}
              className="flex flex-col items-center gap-1 cursor-pointer"
            >
              <div
                className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border-2 ${
                  active ? 'border-[#FF1744]' : 'border-white/10'
                }`}
              >
                <img
                  src={GENERATED_IMAGES.travelSunset}
                  alt={f.name}
                  referrerPolicy="no-referrer"
                  className={`w-full h-full object-cover ${f.css}`}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-200">{f.name}</span>
            </button>
          );
        })}
      </div>

      {/* Color Grading Sliders */}
      <div className="space-y-2 pt-1">
        {(
          [
            { key: 'brightness', label: 'Brightness', min: -50, max: 50 },
            { key: 'contrast', label: 'Contrast', min: -50, max: 50 },
            { key: 'saturation', label: 'Saturation', min: -50, max: 50 },
            { key: 'vignette', label: 'Vignette', min: 0, max: 100 },
          ] as const
        ).map((sl) => {
          const val = currentFilter[sl.key];
          const displayPct =
            sl.min === -50 ? Math.round(val + 50) : Math.round(val);
          return (
            <div key={sl.key} className="flex items-center gap-3">
              <span className="text-xs text-slate-300 w-20">{sl.label}</span>
              <input
                type="range"
                min={sl.min}
                max={sl.max}
                value={val}
                onChange={(e) => update({ [sl.key]: Number(e.target.value) })}
                className="cherry-slider flex-1"
              />
              <span className="text-xs font-mono tabular-nums text-white w-9 text-right">
                {displayPct}%
              </span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] text-xs font-semibold text-white cursor-pointer shrink-0"
      >
        Apply
      </button>
    </div>
  );
};
