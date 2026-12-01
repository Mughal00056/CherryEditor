import React from 'react';
import { ArrowRight, FolderKanban, Keyboard, Settings } from 'lucide-react';
import { AppScreen } from '../types/editor';
import { CherryLogo } from './CherryLogo';

interface MeScreenProps {
  projectCount: number;
  onNavigate: (screen: AppScreen) => void;
  onStartEditing: () => void;
}

export const MeScreen: React.FC<MeScreenProps> = ({
  projectCount,
  onNavigate,
  onStartEditing,
}) => {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-5">
      {/* Splash-style Hero Card matching screenshot bottom center */}
      <div className="relative overflow-hidden rounded-3xl border border-[#FF1744]/30 bg-gradient-to-b from-[#1E0811] via-[#0E090E] to-[#08080D] p-7 flex flex-col items-center text-center space-y-4">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-[#FF1744]/20 blur-3xl pointer-events-none" />
        <CherryLogo size="lg" showText={false} />
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold">
            <span className="text-[#FF2E5B]">Cherry</span>{' '}
            <span className="text-white">Editor</span>
          </h1>
          <p className="text-sm text-slate-300 font-medium">
            Edit Like a Pro On Your Mobile
          </p>
        </div>
        <button
          type="button"
          onClick={onStartEditing}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-[#FF1744]/30 cursor-pointer"
        >
          <span>Start Editing Now</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Menu Links */}
      <div className="rounded-2xl bg-[#13131C] border border-white/8 divide-y divide-white/8">
        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="w-full p-4 flex items-center justify-between hover:bg-white/5 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <FolderKanban className="w-5 h-5 text-[#FF2E5B]" />
            <span className="text-sm font-medium text-white">Saved Projects</span>
          </div>
          <span className="text-xs text-slate-400 tabular-nums">{projectCount}</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('shortcuts')}
          className="w-full p-4 flex items-center justify-between hover:bg-white/5 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Keyboard className="w-5 h-5 text-slate-300" />
            <span className="text-sm font-medium text-white">Keyboard Shortcuts</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="w-full p-4 flex items-center justify-between hover:bg-white/5 cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Settings className="w-5 h-5 text-slate-300" />
            <span className="text-sm font-medium text-white">Editor Settings</span>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-500" />
        </button>
      </div>
    </div>
  );
};
