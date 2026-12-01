import React from 'react';
import {
  ArrowLeft,
  CheckSquare,
  Play,
  Redo2,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';

interface ShortcutsScreenProps {
  onBack: () => void;
}

export const ShortcutsScreen: React.FC<ShortcutsScreenProps> = ({ onBack }) => {
  const shortcuts = [
    { label: 'Play / Pause', keys: 'Space', icon: <Play className="w-4 h-4" /> },
    { label: 'Undo', keys: 'Ctrl + Z', icon: <Undo2 className="w-4 h-4" /> },
    { label: 'Redo', keys: 'Ctrl + Shift + Z', icon: <Redo2 className="w-4 h-4" /> },
    { label: 'Split Clip', keys: 'S', icon: <Scissors className="w-4 h-4" /> },
    { label: 'Delete Selected', keys: 'Del', icon: <Trash2 className="w-4 h-4" /> },
    { label: 'Jump to Start', keys: 'Home', icon: <CheckSquare className="w-4 h-4" /> },
  ];

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D]">
      <header className="px-3 pt-3 pb-2 flex items-center gap-2 border-b border-white/8 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-lg font-semibold text-white">Shortcuts</h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
        {shortcuts.map((item) => (
          <div
            key={item.label}
            className="px-4 py-3.5 rounded-2xl bg-[#13131C] border border-white/8 flex items-center justify-between"
          >
            <div className="flex items-center gap-3 text-slate-200">
              <span className="text-slate-400">{item.icon}</span>
              <span className="text-sm font-medium">{item.label}</span>
            </div>
            <kbd className="px-3 py-1.5 rounded-xl bg-[#1E1E2B] border border-white/10 text-xs font-mono text-slate-200">
              {item.keys}
            </kbd>
          </div>
        ))}
      </div>
    </div>
  );
};
