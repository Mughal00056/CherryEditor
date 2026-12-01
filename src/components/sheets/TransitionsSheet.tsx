import React, { useState } from 'react';
import { TransitionConfig, TransitionType } from '../../types/editor';
import { GENERATED_IMAGES } from '../../utils/sampleMedia';

interface TransitionsSheetProps {
  currentTransition: TransitionConfig;
  onApply: (transition: TransitionConfig) => void;
  onClose: () => void;
}

const TRANSITIONS: {
  type: TransitionType;
  label: string;
  cat: 'Trending' | 'Basic' | '3D' | 'Blur';
}[] = [
  { type: 'fade', label: 'Fade', cat: 'Basic' },
  { type: 'zoomIn', label: 'Zoom In', cat: 'Trending' },
  { type: 'zoomOut', label: 'Zoom Out', cat: 'Trending' },
  { type: 'slideLeft', label: 'Slide Left', cat: 'Basic' },
  { type: 'slideRight', label: 'Slide Right', cat: 'Basic' },
  { type: 'slideUp', label: 'Slide Up', cat: 'Basic' },
  { type: 'spin', label: '3D Spin', cat: '3D' },
  { type: 'flashWhite', label: 'Flash White', cat: 'Trending' },
  { type: 'glitchWipe', label: 'Glitch Wipe', cat: 'Blur' },
];

export const TransitionsSheet: React.FC<TransitionsSheetProps> = ({
  currentTransition,
  onApply,
  onClose,
}) => {
  const [tab, setTab] = useState<'Trending' | 'Basic' | '3D' | 'Blur'>('Trending');
  const [selected, setSelected] = useState<TransitionType>(
    currentTransition.type === 'none' ? 'zoomIn' : currentTransition.type
  );
  const [duration, setDuration] = useState<number>(currentTransition.duration || 0.6);

  const visible =
    tab === 'Trending'
      ? TRANSITIONS
      : TRANSITIONS.filter((t) => t.cat === tab);

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5 max-h-[60vh] flex flex-col">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Transitions</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Close
        </button>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {(['Trending', 'Basic', '3D', 'Blur'] as const).map((t) => (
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

      <div className="grid grid-cols-3 gap-2 overflow-y-auto">
        {visible.map((tr) => {
          const active = selected === tr.type;
          return (
            <button
              key={tr.type}
              type="button"
              onClick={() => setSelected(tr.type)}
              className="flex flex-col items-center gap-1 cursor-pointer"
            >
              <div
                className={`relative w-full aspect-[4/3] rounded-xl overflow-hidden border-2 ${
                  active ? 'border-[#FF1744]' : 'border-white/10'
                }`}
              >
                <img
                  src={GENERATED_IMAGES.travelSunset}
                  alt={tr.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span
                  className={`absolute top-1.5 right-1.5 w-3.5 h-3.5 rounded-full border ${
                    active ? 'bg-[#FF1744] border-white' : 'border-white/70 bg-black/40'
                  }`}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-200">{tr.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-slate-300 w-16">Duration</span>
        <input
          type="range"
          min={0.2}
          max={2.0}
          step={0.1}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
          className="cherry-slider flex-1"
        />
        <span className="text-xs font-mono tabular-nums text-white w-10 text-right">
          {duration.toFixed(1)}s
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          onApply({ type: selected, duration });
          onClose();
        }}
        className="w-full h-11 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] text-xs font-semibold text-white cursor-pointer shrink-0"
      >
        Apply
      </button>
    </div>
  );
};
