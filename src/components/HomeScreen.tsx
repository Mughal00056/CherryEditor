import React from 'react';
import {
  ArrowRight,
  Camera,
  FileStack,
  LayoutGrid,
  Plus,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AppScreen } from '../types/editor';
import { EDITOR_TEMPLATES, GENERATED_IMAGES } from '../utils/sampleMedia';
import { CherryLogo } from './CherryLogo';

interface HomeScreenProps {
  onNavigate: (screen: AppScreen) => void;
  onStartNewProject: () => void;
  onOpenCamera: () => void;
  onApplyAiPreset: () => void;
  onSelectTemplate: (templateId: string) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onNavigate,
  onStartNewProject,
  onOpenCamera,
  onApplyAiPreset,
  onSelectTemplate,
}) => {
  const quickTools = [
    {
      id: 'new',
      label: 'New Project',
      icon: <Plus className="w-6 h-6 text-white" />,
      featured: true,
      onClick: onStartNewProject,
    },
    {
      id: 'templates',
      label: 'Templates',
      icon: <LayoutGrid className="w-6 h-6 text-slate-200" />,
      featured: false,
      onClick: () => onNavigate('explore'),
    },
    {
      id: 'ai',
      label: 'AI Effects',
      icon: <Sparkles className="w-6 h-6 text-[#FF2E5B]" />,
      featured: false,
      onClick: onApplyAiPreset,
    },
    {
      id: 'camera',
      label: 'Camera',
      icon: <Camera className="w-6 h-6 text-slate-200" />,
      featured: false,
      onClick: onOpenCamera,
    },
    {
      id: 'drafts',
      label: 'Drafts',
      icon: <FileStack className="w-6 h-6 text-slate-200" />,
      featured: false,
      onClick: () => onNavigate('projects'),
    },
    {
      id: 'more',
      label: 'Shortcuts',
      icon: <SlidersHorizontal className="w-6 h-6 text-slate-200" />,
      featured: false,
      onClick: () => onNavigate('shortcuts'),
    },
  ];

  return (
    <div className="flex-1 overflow-y-auto px-4 pt-3 pb-6 space-y-5">
      {/* Top Bar */}
      <header className="flex items-center justify-between min-h-[44px]">
        <CherryLogo size="md" showText />
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-label="Open Settings"
          className="w-11 h-11 flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      {/* Hero Promo Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#120A10] min-h-[168px] flex items-center">
        <img
          src={GENERATED_IMAGES.cherryHero}
          alt="Cherry Editor anime hero visual"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-85"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0A080D] via-[#0A080D]/85 to-transparent" />
        <div className="relative z-10 p-5 max-w-[68%] space-y-3">
          <h1 className="font-display text-xl font-bold leading-snug text-white">
            Create Amazing Videos
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            with Cherry Editor · Keyframes, WebGL & HD Export
          </p>
          <button
            type="button"
            onClick={onStartNewProject}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 active:scale-[0.98] text-white text-xs font-semibold shadow-lg shadow-[#FF1744]/30 transition-all cursor-pointer whitespace-nowrap"
          >
            <span>Start Editing</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Quick Tools Grid */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-white">Quick Tools</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {quickTools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={tool.onClick}
              className={`min-h-[88px] rounded-2xl p-3 flex flex-col items-center justify-center gap-2 border transition-all active:scale-[0.97] cursor-pointer ${
                tool.featured
                  ? 'bg-gradient-to-b from-[#2A0E18] to-[#170A10] border-[#FF1744]/40 hover:border-[#FF1744]'
                  : 'bg-[#13131C] border-white/8 hover:border-white/20 hover:bg-[#181824]'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                  tool.featured
                    ? 'bg-gradient-to-br from-[#FF1744] to-[#D91656] shadow-md shadow-[#FF1744]/35'
                    : 'bg-white/8'
                }`}
              >
                {tool.icon}
              </div>
              <span className="text-xs font-medium text-slate-200 whitespace-nowrap">
                {tool.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Trending Templates */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">Trending Templates</h2>
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className="text-xs font-medium text-slate-400 hover:text-white flex items-center gap-1 min-h-[36px] px-1 cursor-pointer"
          >
            <span>See All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {EDITOR_TEMPLATES.slice(0, 3).map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onSelectTemplate(tpl.id)}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-white/10 bg-[#12121B] text-left cursor-pointer"
            >
              <img
                src={tpl.thumbnailUrl}
                alt={tpl.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
              <div className="absolute bottom-2 left-2 right-2">
                <p className="text-[11px] font-semibold text-white truncate">
                  {tpl.title}
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums">
                  {tpl.durationLabel} · {tpl.aspectRatio}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};
