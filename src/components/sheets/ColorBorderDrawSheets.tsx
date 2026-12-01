import React, { useRef, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { DrawingLayer, DrawingStroke, LayerBorderShadow } from '../../types/editor';
import { uid } from '../../utils/sampleMedia';

interface ColorFillSheetProps {
  color: string;
  onChangeColor: (color: string) => void;
  onClose: () => void;
}

const FILL_SWATCHES = [
  '#F5C938',
  '#00E676',
  '#FF1744',
  '#7C5CFF',
  '#00E5FF',
  '#FFFFFF',
  '#11131C',
];

export const ColorFillSheet: React.FC<ColorFillSheetProps> = ({
  color,
  onChangeColor,
  onClose,
}) => {
  return (
    <div className="bg-[#131523] border-t border-white/12 rounded-t-3xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Color & Fill</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-[#00E676] cursor-pointer"
        >
          Done
        </button>
      </div>

      <div className="flex items-center justify-between gap-2">
        {FILL_SWATCHES.map((sw) => (
          <button
            key={sw}
            type="button"
            onClick={() => onChangeColor(sw)}
            className={`w-9 h-9 rounded-full border-2 cursor-pointer ${
              color.toLowerCase() === sw.toLowerCase()
                ? 'border-[#00E676] scale-110'
                : 'border-white/20'
            }`}
            style={{ backgroundColor: sw }}
          />
        ))}
        <input
          type="color"
          value={color}
          onChange={(e) => onChangeColor(e.target.value)}
          className="w-9 h-9 rounded-full bg-transparent cursor-pointer"
          aria-label="Custom fill color"
        />
      </div>
    </div>
  );
};

interface BorderShadowSheetProps {
  value: LayerBorderShadow;
  onChange: (next: LayerBorderShadow) => void;
  onClose: () => void;
}

export const BorderShadowSheet: React.FC<BorderShadowSheetProps> = ({
  value,
  onChange,
  onClose,
}) => {
  return (
    <div className="bg-[#131523] border-t border-white/12 rounded-t-3xl p-4 space-y-3.5">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Border & Shadow</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-semibold text-[#00E676] cursor-pointer"
        >
          Done
        </button>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-300 w-24">Stroke Width</span>
          <input
            type="range"
            min={0}
            max={24}
            value={value.borderWidth}
            onChange={(e) => onChange({ ...value, borderWidth: Number(e.target.value) })}
            className="cherry-slider flex-1"
          />
          <input
            type="color"
            value={value.borderColor}
            onChange={(e) => onChange({ ...value, borderColor: e.target.value })}
            className="w-7 h-7 rounded bg-transparent cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-300 w-24">Shadow Blur</span>
          <input
            type="range"
            min={0}
            max={48}
            value={value.shadowBlur}
            onChange={(e) => onChange({ ...value, shadowBlur: Number(e.target.value) })}
            className="cherry-slider flex-1"
          />
          <input
            type="color"
            value={value.shadowColor}
            onChange={(e) => onChange({ ...value, shadowColor: e.target.value })}
            className="w-7 h-7 rounded bg-transparent cursor-pointer"
          />
        </div>
      </div>
    </div>
  );
};

interface DrawSheetProps {
  currentTime: number;
  onSaveDrawing: (layer: DrawingLayer) => void;
  onClose: () => void;
}

export const DrawSheet: React.FC<DrawSheetProps> = ({
  currentTime,
  onSaveDrawing,
  onClose,
}) => {
  const [strokes, setStrokes] = useState<DrawingStroke[]>([]);
  const [color, setColor] = useState('#00E676');
  const [width, setWidth] = useState(8);
  const drawingRef = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);

  const toNorm = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    return { x, y };
  };

  const handleDown = (e: React.PointerEvent<SVGSVGElement>) => {
    drawingRef.current = true;
    const pt = toNorm(e);
    setStrokes((prev) => [...prev, { color, width, points: [pt] }]);
    (e.target as Element).setPointerCapture(e.pointerId);
  };

  const handleMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drawingRef.current) return;
    const pt = toNorm(e);
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      return [...prev.slice(0, -1), { ...last, points: [...last.points, pt] }];
    });
  };

  const handleUp = () => {
    drawingRef.current = false;
  };

  return (
    <div className="bg-[#131523] border-t border-white/12 rounded-t-3xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">Freehand Vector Draw</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStrokes((s) => s.slice(0, -1))}
            className="p-1.5 rounded-lg bg-white/10 text-slate-200 cursor-pointer"
            aria-label="Undo stroke"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setStrokes([])}
            className="p-1.5 rounded-lg bg-white/10 text-rose-400 cursor-pointer"
            aria-label="Clear drawing"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-white px-2 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Mini Draw Pad */}
      <svg
        ref={svgRef}
        viewBox="-1 -1 2 2"
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        className="w-full h-36 rounded-2xl bg-[#090A12] border border-white/15 touch-none cursor-crosshair"
      >
        {strokes.map((st, idx) => (
          <polyline
            key={idx}
            fill="none"
            stroke={st.color}
            strokeWidth={st.width / 120}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={st.points.map((p) => `${p.x},${p.y}`).join(' ')}
          />
        ))}
      </svg>

      <div className="flex items-center gap-3">
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="w-8 h-8 rounded bg-transparent cursor-pointer"
        />
        <input
          type="range"
          min={2}
          max={22}
          value={width}
          onChange={(e) => setWidth(Number(e.target.value))}
          className="cherry-slider flex-1"
        />
        <button
          type="button"
          disabled={strokes.length === 0}
          onClick={() => {
            onSaveDrawing({
              id: uid('draw'),
              name: 'Vector Draw',
              strokes,
              startTime: currentTime,
              duration: 4,
              transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
              keyframes: [],
              blendMode: 'normal',
              visible: true,
            });
            onClose();
          }}
          className="px-4 py-2 rounded-xl bg-[#00E676] disabled:opacity-40 text-[#051B0E] text-xs font-bold cursor-pointer"
        >
          Add Drawing
        </button>
      </div>
    </div>
  );
};
