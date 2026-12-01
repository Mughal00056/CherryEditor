import React, { useState } from 'react';
import { ArrowLeft, Rocket, X } from 'lucide-react';
import {
  ExportFormat,
  ExportFps,
  ExportResolution,
  VideoProject,
} from '../types/editor';
import {
  ExportProgress,
  ExportResult,
  exportProjectWithFFmpeg,
} from '../engine/ffmpegExporter';
import { GENERATED_IMAGES, getProjectDuration } from '../utils/sampleMedia';

interface ExportScreenProps {
  project: VideoProject;
  onBack: () => void;
  onExportDone: (result: ExportResult) => void;
}

export const ExportScreen: React.FC<ExportScreenProps> = ({
  project,
  onBack,
  onExportDone,
}) => {
  const [resolution, setResolution] = useState<ExportResolution>(
    project.resolution || '1080P'
  );
  const [fps, setFps] = useState<ExportFps>(project.fps || 30);
  const [format, setFormat] = useState<ExportFormat>('MP4');
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelSignalRef = React.useRef<{ cancelled: boolean }>({ cancelled: false });

  const duration = getProjectDuration(project);
  const resFactor =
    resolution === '4K' ? 3.4 : resolution === '2K' ? 2.1 : resolution === '1080P' ? 1.2 : 0.65;
  const fpsFactor = fps === 60 ? 1.55 : fps === 30 ? 1.0 : 0.85;
  const fmtFactor = format === 'GIF' ? 0.8 : format === 'WEBM' ? 0.75 : 1.0;
  const estMB = Math.max(2, Math.round(duration * 1.15 * resFactor * fpsFactor * fmtFactor));

  const startExport = async () => {
    setError(null);
    setExporting(true);
    cancelSignalRef.current = { cancelled: false };

    try {
      const res = await exportProjectWithFFmpeg(
        project,
        resolution,
        fps,
        format,
        (p) => setProgress(p),
        cancelSignalRef.current
      );
      setExporting(false);
      onExportDone(res);
    } catch (err) {
      setExporting(false);
      const msg = err instanceof Error ? err.message : 'Export failed';
      if (msg !== 'Export cancelled') {
        setError(msg);
      }
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D] relative">
      <header className="px-3 pt-3 pb-2 flex items-center gap-2 border-b border-white/8 shrink-0">
        <button
          type="button"
          disabled={exporting}
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 disabled:opacity-40 text-white cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-lg font-semibold text-white">
          Export Video
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Resolution */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300 block">
            Resolution
          </label>
          <div className="grid grid-cols-4 gap-2">
            {(['720P', '1080P', '2K', '4K'] as ExportResolution[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setResolution(r)}
                className={`py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  resolution === r
                    ? 'bg-[#FF1744] text-white shadow-md shadow-[#FF1744]/30'
                    : 'bg-[#161622] text-slate-300 hover:text-white border border-white/8'
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* Frame Rate */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300 block">
            Frame Rate
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([24, 30, 60] as ExportFps[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFps(f)}
                className={`py-2.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                  fps === f
                    ? 'bg-[#FF1744] text-white shadow-md shadow-[#FF1744]/30'
                    : 'bg-[#161622] text-slate-300 hover:text-white border border-white/8'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Format */}
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-slate-300">Format</label>
          <select
            value={format}
            onChange={(e) => setFormat(e.target.value as ExportFormat)}
            className="bg-[#161622] border border-white/12 rounded-xl px-4 py-2 text-xs font-semibold text-white outline-none cursor-pointer"
          >
            <option value="MP4">MP4 (H.264)</option>
            <option value="WEBM">WEBM (VP8)</option>
            <option value="GIF">GIF Animated</option>
          </select>
        </div>

        {/* Thumbnail Preview */}
        <div className="space-y-2 pt-1">
          <div className="aspect-video w-full rounded-2xl overflow-hidden border border-white/10 bg-black">
            <img
              src={project.thumbnailUrl || GENERATED_IMAGES.cherryHero}
              alt={project.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-center text-xs text-slate-400 tabular-nums">
            Estimated Size: ~{estMB}MB · Duration: {duration.toFixed(1)}s
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300">
            {error}
          </div>
        )}
      </div>

      {/* Bottom Export CTA */}
      <div className="p-4 pt-2 border-t border-white/8 bg-[#08080D] shrink-0">
        <button
          type="button"
          disabled={exporting}
          onClick={startExport}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF1744]/25 cursor-pointer"
        >
          <Rocket className="w-4 h-4" />
          <span>Export Now</span>
        </button>
      </div>

      {/* FFmpeg.wasm Progress Overlay */}
      {exporting && (
        <div className="absolute inset-0 z-40 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-6">
          <div className="w-full max-w-xs rounded-3xl bg-[#13131C] border border-white/15 p-6 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full border-4 border-white/10 border-t-[#FF1744] animate-spin" />
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold text-white tabular-nums">
                {progress?.percent ?? 0}%
              </h2>
              <p className="text-xs text-slate-300">
                {progress?.message || 'Initializing FFmpeg.wasm...'}
              </p>
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#FF1744] to-[#FF5277] transition-all duration-150"
                style={{ width: `${progress?.percent ?? 0}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                cancelSignalRef.current.cancelled = true;
                setExporting(false);
              }}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel Export</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
