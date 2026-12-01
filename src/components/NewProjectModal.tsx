import React, { useState } from 'react';
import { Minus, Pencil, Plus, X } from 'lucide-react';
import { AspectRatio, ExportResolution } from '../types/editor';
import { getDimensionsForProject } from '../utils/sampleMedia';

interface NewProjectModalProps {
  onClose: () => void;
  onCreate: (config: {
    title: string;
    aspectRatio: AspectRatio;
    resolution: ExportResolution;
    fps: number;
    backgroundColor: string;
    customWidth?: number;
    customHeight?: number;
  }) => void;
}

const RATIOS: { id: AspectRatio; label: string; boxClass: string }[] = [
  { id: '16:9', label: '16:9', boxClass: 'w-7 h-4' },
  { id: '9:16', label: '9:16', boxClass: 'w-4 h-7' },
  { id: '4:5', label: '4:5', boxClass: 'w-5 h-6' },
  { id: '1:1', label: '1:1', boxClass: 'w-6 h-6' },
  { id: '21:9', label: '21:9', boxClass: 'w-8 h-3.5' },
];

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  onClose,
  onCreate,
}) => {
  const [title, setTitle] = useState('New project 4');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('9:16');
  const [resolution, setResolution] = useState<ExportResolution>('1080P');
  const [fps, setFps] = useState<number>(60);
  const [backgroundColor, setBackgroundColor] = useState<string>('#000000');
  const [customMode, setCustomMode] = useState(false);
  const [customWidth, setCustomWidth] = useState(1080);
  const [customHeight, setCustomHeight] = useState(1920);

  const dims = getDimensionsForProject(
    customMode ? 'custom' : aspectRatio,
    resolution,
    1,
    customWidth,
    customHeight
  );

  const bgLabel =
    backgroundColor === '#000000'
      ? 'Black'
      : backgroundColor === '#FFFFFF'
      ? 'White'
      : backgroundColor === 'transparent'
      ? 'Transparent'
      : 'Custom';

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center justify-center">
      <div className="w-full max-w-[420px] max-h-[92dvh] rounded-t-3xl md:rounded-3xl bg-[#151726] border border-white/10 flex flex-col overflow-hidden shadow-2xl">
        {/* Drag Handle */}
        <div className="pt-2.5 pb-1 flex justify-center shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/25" />
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-5 space-y-5">
          {/* Project Name Input */}
          <div className="flex items-center justify-between gap-2 border-b border-white/12 pb-2.5">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project name..."
              className="flex-1 bg-transparent text-base font-semibold text-white outline-none"
            />
            {title && (
              <button
                type="button"
                onClick={() => setTitle('')}
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-slate-200 cursor-pointer"
                aria-label="Clear title"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Most Used Presets */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-400">Your most used</p>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setCustomMode(false);
                  setAspectRatio('9:16');
                  setResolution('1080P');
                  setFps(60);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                  aspectRatio === '9:16' && resolution === '1080P' && fps === 60
                    ? 'bg-[#00E676]/15 border-[#00E676]/40 text-[#00E676]'
                    : 'bg-[#1E2133] border-white/10 text-slate-300'
                }`}
              >
                1080 × 1920 · 60 fps
              </button>
              <button
                type="button"
                onClick={() => {
                  setCustomMode(false);
                  setAspectRatio('9:16');
                  setResolution('720P');
                  setFps(60);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                  aspectRatio === '9:16' && resolution === '720P' && fps === 60
                    ? 'bg-[#00E676]/15 border-[#00E676]/40 text-[#00E676]'
                    : 'bg-[#1E2133] border-white/10 text-slate-300'
                }`}
              >
                720 × 1280 · 60 fps
              </button>
            </div>
          </div>

          {/* Aspect Ratio Cards */}
          <div className="grid grid-cols-5 gap-2">
            {RATIOS.map((r) => {
              const active = !customMode && aspectRatio === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setCustomMode(false);
                    setAspectRatio(r.id);
                  }}
                  className={`py-3 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-all cursor-pointer ${
                    active
                      ? 'bg-[#00E676] border-[#00E676] text-[#051B0E] shadow-[0_0_20px_rgba(0,230,118,0.3)]'
                      : 'bg-[#1C1F30] border-white/10 text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div
                    className={`${r.boxClass} rounded-[3px] ${
                      active ? 'bg-[#064E27]' : 'bg-white/25'
                    }`}
                  />
                  <span className="text-[11px] font-bold">{r.label}</span>
                </button>
              );
            })}
          </div>

          {/* Custom Size */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setCustomMode(!customMode)}
              className={`w-full py-3 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
                customMode
                  ? 'bg-[#00E676]/15 border-[#00E676] text-[#00E676]'
                  : 'bg-[#1C1F30] border-white/10 text-white hover:border-white/25'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Custom size</span>
            </button>

            {customMode && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <label className="bg-[#1C1F30] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-400">W</span>
                  <input
                    type="number"
                    min={240}
                    max={3840}
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value) || 1080)}
                    className="w-20 bg-transparent text-right text-white font-mono outline-none"
                  />
                </label>
                <label className="bg-[#1C1F30] border border-white/10 rounded-xl px-3 py-2 flex items-center justify-between text-xs">
                  <span className="text-slate-400">H</span>
                  <input
                    type="number"
                    min={240}
                    max={3840}
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value) || 1920)}
                    className="w-20 bg-transparent text-right text-white font-mono outline-none"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Resolution Row */}
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">Resolution</p>
              <p className="text-xs text-slate-400 tabular-nums">
                Composition size {dims.width} × {dims.height}
              </p>
            </div>
            <select
              value={resolution}
              onChange={(e) => setResolution(e.target.value as ExportResolution)}
              className="bg-[#1E2133] border border-white/10 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-white outline-none cursor-pointer"
            >
              <option value="720P">720p (HD)</option>
              <option value="1080P">1080p (FHD)</option>
              <option value="2K">2K (QHD)</option>
              <option value="4K">4K (UHD)</option>
            </select>
          </div>

          {/* Frame Rate Row & Emerald Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-white">Frames per second</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="bg-[#1E2133] border border-white/10 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white outline-none cursor-pointer"
              >
                <option value={24}>24 fps</option>
                <option value={30}>30 fps</option>
                <option value={60}>60 fps</option>
                <option value={90}>90 fps</option>
                <option value={120}>120 fps</option>
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setFps((f) => Math.max(1, f - 1))}
                className="w-10 h-10 rounded-full bg-[#1E2133] hover:bg-[#272B42] flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Decrease fps"
              >
                <Minus className="w-4 h-4" />
              </button>

              <div className="flex-1 space-y-1">
                <div className="relative h-7 rounded-xl bg-[#1C1F30] overflow-hidden flex items-center px-1">
                  <div
                    className="h-5 rounded-lg bg-[#00E676] transition-all"
                    style={{ width: `${Math.max(6, (fps / 120) * 100)}%` }}
                  />
                  <input
                    type="range"
                    min={1}
                    max={120}
                    value={fps}
                    onChange={(e) => setFps(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    aria-label="FPS slider"
                  />
                </div>
                <div className="flex justify-between text-[10px] text-slate-400 tabular-nums px-1">
                  <span>1 fps</span>
                  <span>120 fps</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFps((f) => Math.min(120, f + 1))}
                className="w-10 h-10 rounded-full bg-[#1E2133] hover:bg-[#272B42] flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Increase fps"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Background Selector */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-white">Background</span>
            <div className="flex items-center gap-2 bg-[#1E2133] border border-white/10 rounded-2xl px-3 py-2">
              <span
                className="w-4 h-4 rounded border border-white/25"
                style={{
                  backgroundColor:
                    backgroundColor === 'transparent' ? '#24273A' : backgroundColor,
                }}
              />
              <select
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
                className="bg-transparent text-xs font-semibold text-white outline-none cursor-pointer"
              >
                <option value="#000000" className="bg-[#151726]">Black</option>
                <option value="#FFFFFF" className="bg-[#151726]">White</option>
                <option value="#0D080C" className="bg-[#151726]">Cherry Dark</option>
                <option value="transparent" className="bg-[#151726]">Transparent</option>
              </select>
              <span className="sr-only">{bgLabel}</span>
            </div>
          </div>

          {/* Create & Cancel Actions */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-11 h-11 rounded-xl hover:bg-white/10 flex items-center justify-center text-slate-300 cursor-pointer"
              aria-label="Cancel"
            >
              <X className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                onCreate({
                  title: title.trim() || 'New Project',
                  aspectRatio: customMode ? 'custom' : aspectRatio,
                  resolution,
                  fps,
                  backgroundColor,
                  customWidth: customMode ? customWidth : undefined,
                  customHeight: customMode ? customHeight : undefined,
                })
              }
              className="px-6 py-3 rounded-2xl bg-[#00E676]/15 hover:bg-[#00E676] text-[#00E676] hover:text-[#051B0E] font-bold text-xs tracking-wide transition-colors cursor-pointer"
            >
              CREATE PROJECT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
