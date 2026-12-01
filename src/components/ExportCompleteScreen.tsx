import React, { useState } from 'react';
import { ArrowLeft, Check, Download, Play, X } from 'lucide-react';
import { ExportResult } from '../engine/ffmpegExporter';

interface ExportCompleteScreenProps {
  result: ExportResult;
  thumbnailUrl: string;
  onDone: () => void;
  onBackToEditor: () => void;
}

export const ExportCompleteScreen: React.FC<ExportCompleteScreenProps> = ({
  result,
  thumbnailUrl,
  onDone,
  onBackToEditor,
}) => {
  const [playerOpen, setPlayerOpen] = useState(false);
  const sizeMB = (result.sizeBytes / (1024 * 1024)).toFixed(2);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = result.url;
    a.download = result.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D] relative">
      <header className="px-3 pt-3 pb-2 flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBackToEditor}
          aria-label="Back to Editor"
          className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onDone}
          className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
        >
          Done
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col items-center justify-center text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/30">
          <Check className="w-8 h-8 text-white stroke-[3]" />
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold text-white">
            Export Complete!
          </h1>
          <p className="text-xs text-slate-400 tabular-nums">
            Saved ({sizeMB} MB · {result.format} · {(result.renderMs / 1000).toFixed(1)}s render)
          </p>
        </div>

        <div className="w-full aspect-video rounded-2xl overflow-hidden border border-white/15 bg-black relative">
          {result.format === 'GIF' ? (
            <img
              src={result.url}
              alt="Exported GIF"
              className="w-full h-full object-contain"
            />
          ) : (
            <img
              src={thumbnailUrl}
              alt="Export thumbnail"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          )}
        </div>

        <div className="w-full space-y-2.5 pt-2">
          <button
            type="button"
            onClick={() => setPlayerOpen(true)}
            className="w-full h-12 rounded-xl bg-[#1A1A26] hover:bg-[#232332] border border-white/12 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play Video</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#FF1744]/25 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Save Video ({result.format})</span>
          </button>
        </div>
      </div>

      {playerOpen && (
        <div className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setPlayerOpen(false)}
            className="self-end mb-3 w-11 h-11 rounded-xl bg-white/10 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          {result.format === 'GIF' ? (
            <img
              src={result.url}
              alt="Exported GIF preview"
              className="max-h-[75vh] max-w-full rounded-2xl border border-white/15"
            />
          ) : (
            <video
              src={result.url}
              controls
              autoPlay
              playsInline
              className="max-h-[75vh] max-w-full rounded-2xl border border-white/15 bg-black"
            />
          )}
        </div>
      )}
    </div>
  );
};
