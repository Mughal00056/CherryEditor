import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { EDITOR_TEMPLATES } from '../utils/sampleMedia';

interface ExploreScreenProps {
  onSelectTemplate: (templateId: string) => void;
}

export const ExploreScreen: React.FC<ExploreScreenProps> = ({
  onSelectTemplate,
}) => {
  const [filter, setFilter] = useState<string>('All');
  const categories = ['All', 'Anime', 'Velocity', 'Vlog', 'Trending'];

  const list =
    filter === 'All'
      ? EDITOR_TEMPLATES
      : EDITOR_TEMPLATES.filter((t) => t.category === filter);

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <header className="px-4 pt-3 pb-2 border-b border-white/8 shrink-0 space-y-3">
        <h1 className="font-display text-lg font-semibold text-white">
          Explore Templates
        </h1>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === cat
                  ? 'bg-[#FF1744] text-white'
                  : 'bg-[#161622] text-slate-300 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-4 grid grid-cols-2 gap-3">
        {list.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-2xl overflow-hidden bg-[#13131C] border border-white/10 flex flex-col"
          >
            <div className="relative aspect-[9/12] bg-black overflow-hidden">
              <img
                src={tpl.thumbnailUrl}
                alt={tpl.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
              <div className="absolute bottom-2 left-2.5 right-2.5">
                <p className="text-xs font-semibold text-white truncate">
                  {tpl.title}
                </p>
                <p className="text-[10px] text-slate-300 tabular-nums">
                  {tpl.durationLabel} · {tpl.aspectRatio}
                </p>
              </div>
            </div>
            <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
              <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug">
                {tpl.description}
              </p>
              <button
                type="button"
                onClick={() => onSelectTemplate(tpl.id)}
                className="w-full py-2 rounded-xl bg-[#FF1744] hover:bg-[#FF2E5B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Use Template</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
