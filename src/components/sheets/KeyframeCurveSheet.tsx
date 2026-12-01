import React, { useRef, useState } from 'react';
import { Diamond, Plus, Trash2 } from 'lucide-react';
import {
  BezierEasing,
  BlendMode,
  ChromaKeyConfig,
  EasingPreset,
  Keyframe,
  MaskConfig,
  MaskShape,
  TransformState,
  VelocityCurveType,
} from '../../types/editor';
import { createEasing, EASING_PRESETS } from '../../utils/easing';
import { uid } from '../../utils/sampleMedia';

interface KeyframeCurveSheetProps {
  initialTab?: 'transform' | 'curve' | 'speed' | 'mask';
  localTime: number;
  duration: number;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
  speed?: number;
  velocityCurve?: VelocityCurveType;
  reverse?: boolean;
  motionBlur?: number;
  mask?: MaskConfig;
  chromaKey?: ChromaKeyConfig;
  isClip: boolean;
  onUpdateTransform: (t: TransformState) => void;
  onUpdateKeyframes: (kfs: Keyframe[]) => void;
  onUpdateBlendMode: (b: BlendMode) => void;
  onUpdateClipExtras?: (patch: {
    speed?: number;
    velocityCurve?: VelocityCurveType;
    reverse?: boolean;
    motionBlur?: number;
    mask?: MaskConfig;
    chromaKey?: ChromaKeyConfig;
  }) => void;
  onClose: () => void;
}

export const KeyframeCurveSheet: React.FC<KeyframeCurveSheetProps> = ({
  initialTab = 'transform',
  localTime,
  duration,
  transform,
  keyframes,
  blendMode,
  speed = 1,
  velocityCurve = 'normal',
  reverse = false,
  motionBlur = 0,
  mask = { shape: 'none', feather: 12, invert: false, size: 0.75, angle: 0 },
  chromaKey = { enabled: false, color: '#00ff00', tolerance: 32, softness: 12 },
  isClip,
  onUpdateTransform,
  onUpdateKeyframes,
  onUpdateBlendMode,
  onUpdateClipExtras,
  onClose,
}) => {
  const [tab, setTab] = useState<'transform' | 'curve' | 'speed' | 'mask'>(
    initialTab
  );
  const svgRef = useRef<SVGSVGElement>(null);
  const [draggingHandle, setDraggingHandle] = useState<'p1' | 'p2' | null>(null);

  const clampedLocal = Math.min(Math.max(0, localTime), Math.max(0.01, duration));
  const nearbyKf = keyframes.find((k) => Math.abs(k.time - clampedLocal) < 0.12);

  // Active easing belongs to the next keyframe or nearby keyframe
  const sortedKfs = [...keyframes].sort((a, b) => a.time - b.time);
  const targetCurveKf =
    nearbyKf ||
    sortedKfs.find((k) => k.time >= clampedLocal) ||
    sortedKfs[sortedKfs.length - 1];

  const activeEasing: BezierEasing =
    targetCurveKf?.easing || createEasing('easeInOut');

  const toggleKeyframeHere = () => {
    if (nearbyKf) {
      onUpdateKeyframes(keyframes.filter((k) => k.id !== nearbyKf.id));
    } else {
      const nextKf: Keyframe = {
        id: uid('kf'),
        time: Number(clampedLocal.toFixed(2)),
        x: transform.x,
        y: transform.y,
        scale: transform.scale,
        rotation: transform.rotation,
        opacity: transform.opacity,
        easing: createEasing('easeInOut'),
      };
      onUpdateKeyframes([...keyframes, nextKf].sort((a, b) => a.time - b.time));
    }
  };

  const applyTransformValue = (patch: Partial<TransformState>) => {
    const merged = { ...transform, ...patch };
    onUpdateTransform(merged);
    if (nearbyKf) {
      onUpdateKeyframes(
        keyframes.map((k) =>
          k.id === nearbyKf.id
            ? {
                ...k,
                x: merged.x,
                y: merged.y,
                scale: merged.scale,
                rotation: merged.rotation,
                opacity: merged.opacity,
              }
            : k
        )
      );
    }
  };

  const updateActiveEasing = (easing: BezierEasing) => {
    if (!targetCurveKf) {
      // Auto-create 2 keyframes if none exist so curve has an active span
      const k0: Keyframe = {
        id: uid('kf'),
        time: 0,
        ...transform,
        easing: createEasing('linear'),
      };
      const k1: Keyframe = {
        id: uid('kf'),
        time: Number(Math.max(1, duration * 0.5).toFixed(2)),
        ...transform,
        scale: Number((transform.scale * 1.15).toFixed(2)),
        easing,
      };
      onUpdateKeyframes([k0, k1]);
      return;
    }
    onUpdateKeyframes(
      keyframes.map((k) => (k.id === targetCurveKf.id ? { ...k, easing } : k))
    );
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left - 16) / (rect.width - 32)));
    const ny = Math.min(1.4, Math.max(-0.4, 1 - (e.clientY - rect.top - 16) / (rect.height - 32)));

    const next: BezierEasing = {
      ...activeEasing,
      preset: 'custom',
      p1x: draggingHandle === 'p1' ? Number(nx.toFixed(2)) : activeEasing.p1x,
      p1y: draggingHandle === 'p1' ? Number(ny.toFixed(2)) : activeEasing.p1y,
      p2x: draggingHandle === 'p2' ? Number(nx.toFixed(2)) : activeEasing.p2x,
      p2y: draggingHandle === 'p2' ? Number(ny.toFixed(2)) : activeEasing.p2y,
    };
    updateActiveEasing(next);
  };

  // SVG coordinates for 180x140 viewport with 16px padding
  const pad = 16;
  const boxW = 148;
  const boxH = 108;
  const toSvgX = (v: number) => pad + v * boxW;
  const toSvgY = (v: number) => pad + (1 - v) * boxH;

  return (
    <div className="bg-[#0E0E16] border-t border-white/12 rounded-t-3xl p-4 space-y-3 max-h-[66vh] flex flex-col">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-semibold text-white">
            Motion & Pro Tools
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-[#FF2E5B]">
            {clampedLocal.toFixed(2)}s
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-slate-400 hover:text-white px-2 py-1 cursor-pointer"
        >
          Done
        </button>
      </div>

      {/* Sub-navigation */}
      <div className={`grid gap-1.5 ${isClip ? 'grid-cols-4' : 'grid-cols-2'}`}>
        <button
          type="button"
          onClick={() => setTab('transform')}
          className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
            tab === 'transform' ? 'bg-[#FF1744] text-white' : 'bg-[#171724] text-slate-300'
          }`}
        >
          Keyframes
        </button>
        <button
          type="button"
          onClick={() => setTab('curve')}
          className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
            tab === 'curve' ? 'bg-[#FF1744] text-white' : 'bg-[#171724] text-slate-300'
          }`}
        >
          Graph Curve
        </button>
        {isClip && (
          <>
            <button
              type="button"
              onClick={() => setTab('speed')}
              className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                tab === 'speed' ? 'bg-[#FF1744] text-white' : 'bg-[#171724] text-slate-300'
              }`}
            >
              Velocity
            </button>
            <button
              type="button"
              onClick={() => setTab('mask')}
              className={`py-1.5 rounded-xl text-xs font-medium cursor-pointer ${
                tab === 'mask' ? 'bg-[#FF1744] text-white' : 'bg-[#171724] text-slate-300'
              }`}
            >
              Mask & FX
            </button>
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {tab === 'transform' && (
          <>
            {/* Keyframe Action Bar */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#161622] border border-white/8">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <Diamond className="w-4 h-4 text-[#FF2E5B] shrink-0" />
                <span className="text-xs text-slate-300 whitespace-nowrap">
                  {keyframes.length} Keyframes
                </span>
                {sortedKfs.map((k) => (
                  <span
                    key={k.id}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums ${
                      k.id === nearbyKf?.id
                        ? 'bg-[#FF1744] text-white'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {k.time.toFixed(1)}s
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={toggleKeyframeHere}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0 cursor-pointer ${
                  nearbyKf
                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                    : 'bg-[#FF1744] text-white'
                }`}
              >
                {nearbyKf ? <Trash2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{nearbyKf ? 'Remove' : 'Add Keyframe'}</span>
              </button>
            </div>

            {/* Sliders */}
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 w-16">Pos X</span>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={transform.x}
                  onChange={(e) => applyTransformValue({ x: Number(e.target.value) })}
                  className="cherry-slider flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-white w-12 text-right">
                  {Math.round(transform.x * 100)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 w-16">Pos Y</span>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={transform.y}
                  onChange={(e) => applyTransformValue({ y: Number(e.target.value) })}
                  className="cherry-slider flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-white w-12 text-right">
                  {Math.round(transform.y * 100)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 w-16">Scale</span>
                <input
                  type="range"
                  min={0.2}
                  max={3}
                  step={0.05}
                  value={transform.scale}
                  onChange={(e) => applyTransformValue({ scale: Number(e.target.value) })}
                  className="cherry-slider flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-white w-12 text-right">
                  {transform.scale.toFixed(2)}x
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 w-16">Rotate</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={transform.rotation}
                  onChange={(e) => applyTransformValue({ rotation: Number(e.target.value) })}
                  className="cherry-slider flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-white w-12 text-right">
                  {Math.round(transform.rotation)}°
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-300 w-16">Opacity</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={transform.opacity}
                  onChange={(e) => applyTransformValue({ opacity: Number(e.target.value) })}
                  className="cherry-slider flex-1"
                />
                <span className="text-xs font-mono tabular-nums text-white w-12 text-right">
                  {Math.round(transform.opacity * 100)}%
                </span>
              </div>
            </div>
          </>
        )}

        {tab === 'curve' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              {/* Interactive Alight Motion Cubic-Bezier Graph */}
              <svg
                ref={svgRef}
                viewBox="0 0 180 140"
                className="w-44 h-36 rounded-2xl bg-[#161622] border border-white/12 shrink-0 touch-none select-none"
                onPointerMove={handleSvgPointerMove}
                onPointerUp={() => setDraggingHandle(null)}
                onPointerLeave={() => setDraggingHandle(null)}
              >
                {/* Grid */}
                <rect x={pad} y={pad} width={boxW} height={boxH} fill="none" stroke="rgba(255,255,255,0.1)" />
                <line x1={pad} y1={pad + boxH / 2} x2={pad + boxW} y2={pad + boxH / 2} stroke="rgba(255,255,255,0.06)" />
                <line x1={pad + boxW / 2} y1={pad} x2={pad + boxW / 2} y2={pad + boxH} stroke="rgba(255,255,255,0.06)" />

                {/* Control Arms */}
                <line
                  x1={toSvgX(0)}
                  y1={toSvgY(0)}
                  x2={toSvgX(activeEasing.p1x)}
                  y2={toSvgY(activeEasing.p1y)}
                  stroke="rgba(255,255,255,0.35)"
                  strokeDasharray="3 2"
                />
                <line
                  x1={toSvgX(1)}
                  y1={toSvgY(1)}
                  x2={toSvgX(activeEasing.p2x)}
                  y2={toSvgY(activeEasing.p2y)}
                  stroke="rgba(255,255,255,0.35)"
                  strokeDasharray="3 2"
                />

                {/* Cubic Bezier Path */}
                <path
                  d={`M ${toSvgX(0)} ${toSvgY(0)} C ${toSvgX(activeEasing.p1x)} ${toSvgY(activeEasing.p1y)}, ${toSvgX(activeEasing.p2x)} ${toSvgY(activeEasing.p2y)}, ${toSvgX(1)} ${toSvgY(1)}`}
                  fill="none"
                  stroke="#FF1744"
                  strokeWidth="3"
                />

                {/* Draggable Handles */}
                <circle
                  cx={toSvgX(activeEasing.p1x)}
                  cy={toSvgY(activeEasing.p1y)}
                  r="7"
                  fill="#FFFFFF"
                  stroke="#FF1744"
                  strokeWidth="2.5"
                  className="cursor-grab"
                  onPointerDown={() => setDraggingHandle('p1')}
                />
                <circle
                  cx={toSvgX(activeEasing.p2x)}
                  cy={toSvgY(activeEasing.p2y)}
                  r="7"
                  fill="#F5B82E"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  className="cursor-grab"
                  onPointerDown={() => setDraggingHandle('p2')}
                />
              </svg>

              <div className="flex-1 grid grid-cols-1 gap-1.5">
                {(Object.keys(EASING_PRESETS) as Exclude<EasingPreset, 'custom'>[]).map(
                  (preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateActiveEasing(createEasing(preset))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium text-left cursor-pointer ${
                        activeEasing.preset === preset
                          ? 'bg-[#FF1744] text-white'
                          : 'bg-[#161622] text-slate-300 hover:text-white'
                      }`}
                    >
                      {EASING_PRESETS[preset].label}
                    </button>
                  )
                )}
              </div>
            </div>
            <p className="text-[11px] text-slate-400">
              Drag the white and gold graph handles to shape Alight Motion keyframe acceleration.
            </p>
          </div>
        )}

        {tab === 'speed' && isClip && onUpdateClipExtras && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300 w-20">Speed</span>
              <input
                type="range"
                min={0.25}
                max={4}
                step={0.25}
                value={speed}
                onChange={(e) => onUpdateClipExtras({ speed: Number(e.target.value) })}
                className="cherry-slider flex-1"
              />
              <span className="text-xs font-mono tabular-nums text-white w-10 text-right">
                {speed.toFixed(2)}x
              </span>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 block">Velocity Curve Presets</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'normal', label: 'Normal' },
                    { id: 'hero', label: 'Hero' },
                    { id: 'bullet', label: 'Bullet' },
                    { id: 'montage', label: 'Montage' },
                    { id: 'flashIn', label: 'Flash In' },
                    { id: 'flashOut', label: 'Flash Out' },
                  ] as { id: VelocityCurveType; label: string }[]
                ).map((vc) => (
                  <button
                    key={vc.id}
                    type="button"
                    onClick={() => onUpdateClipExtras({ velocityCurve: vc.id })}
                    className={`py-2 rounded-xl text-xs font-medium cursor-pointer ${
                      velocityCurve === vc.id
                        ? 'bg-[#FF1744] text-white'
                        : 'bg-[#161622] text-slate-300'
                    }`}
                  >
                    {vc.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-300 w-20">Motion Blur</span>
              <input
                type="range"
                min={0}
                max={100}
                value={motionBlur}
                onChange={(e) => onUpdateClipExtras({ motionBlur: Number(e.target.value) })}
                className="cherry-slider flex-1"
              />
              <span className="text-xs font-mono tabular-nums text-white w-10 text-right">
                {motionBlur}%
              </span>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs text-slate-300">Reverse Playback</span>
              <button
                type="button"
                onClick={() => onUpdateClipExtras({ reverse: !reverse })}
                className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                  reverse ? 'bg-[#FF1744]' : 'bg-white/20'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white transition-transform ${
                    reverse ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>
        )}

        {tab === 'mask' && isClip && onUpdateClipExtras && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 block">Blend Mode</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['normal', 'screen', 'multiply', 'overlay', 'add', 'difference'] as BlendMode[]).map(
                  (bm) => (
                    <button
                      key={bm}
                      type="button"
                      onClick={() => onUpdateBlendMode(bm)}
                      className={`py-1.5 rounded-xl text-xs font-medium capitalize cursor-pointer ${
                        blendMode === bm
                          ? 'bg-[#FF1744] text-white'
                          : 'bg-[#161622] text-slate-300'
                      }`}
                    >
                      {bm}
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-slate-300 block">Vector Mask</span>
              <div className="grid grid-cols-5 gap-1.5">
                {(['none', 'circle', 'rectangle', 'linear', 'mirror'] as MaskShape[]).map(
                  (ms) => (
                    <button
                      key={ms}
                      type="button"
                      onClick={() =>
                        onUpdateClipExtras({ mask: { ...mask, shape: ms } })
                      }
                      className={`py-1.5 rounded-xl text-[11px] font-medium capitalize cursor-pointer ${
                        mask.shape === ms
                          ? 'bg-[#FF1744] text-white'
                          : 'bg-[#161622] text-slate-300'
                      }`}
                    >
                      {ms}
                    </button>
                  )
                )}
              </div>
              {mask.shape !== 'none' && (
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-xs text-slate-300 w-16">Size</span>
                  <input
                    type="range"
                    min={0.2}
                    max={1.4}
                    step={0.05}
                    value={mask.size}
                    onChange={(e) =>
                      onUpdateClipExtras({
                        mask: { ...mask, size: Number(e.target.value) },
                      })
                    }
                    className="cherry-slider flex-1"
                  />
                  <span className="text-xs font-mono tabular-nums text-white w-10 text-right">
                    {Math.round(mask.size * 100)}%
                  </span>
                </div>
              )}
            </div>

            {/* Chroma Key */}
            <div className="p-3 rounded-xl bg-[#161622] border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white">Chroma Key (Green Screen)</span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateClipExtras({
                      chromaKey: { ...chromaKey, enabled: !chromaKey.enabled },
                    })
                  }
                  className={`w-10 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    chromaKey.enabled ? 'bg-[#FF1744]' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`w-4 h-4 rounded-full bg-white transition-transform ${
                      chromaKey.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              {chromaKey.enabled && (
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={chromaKey.color}
                    onChange={(e) =>
                      onUpdateClipExtras({
                        chromaKey: { ...chromaKey, color: e.target.value },
                      })
                    }
                    className="w-7 h-7 rounded bg-transparent cursor-pointer"
                  />
                  <input
                    type="range"
                    min={5}
                    max={80}
                    value={chromaKey.tolerance}
                    onChange={(e) =>
                      onUpdateClipExtras({
                        chromaKey: { ...chromaKey, tolerance: Number(e.target.value) },
                      })
                    }
                    className="cherry-slider flex-1"
                  />
                  <span className="text-xs font-mono tabular-nums text-white">
                    {chromaKey.tolerance}%
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
