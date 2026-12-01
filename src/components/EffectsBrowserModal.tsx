import React, { useState } from 'react';
import { ArrowLeft, Search, Sparkles, Star, X } from 'lucide-react';
import {
  EffectCategory,
  EffectLayer,
  EffectSource,
} from '../types/editor';
import {
  CatalogEffectItem,
  EFFECT_CATEGORIES,
  EFFECTS_CATALOG,
} from '../utils/effectsCatalog';
import { uid } from '../utils/sampleMedia';

interface EffectsBrowserModalProps {
  currentTime: number;
  existingEffect: EffectLayer | null;
  onApply: (fx: EffectLayer) => void;
  onClose: () => void;
}

export const EffectsBrowserModal: React.FC<EffectsBrowserModalProps> = ({
  currentTime,
  existingEffect,
  onApply,
  onClose,
}) => {
  const [sourceFilter, setSourceFilter] = useState<EffectSource>('All');
  const [selectedCategory, setSelectedCategory] = useState<EffectCategory | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('cherry_fav_fx') || '["fx_glow_ae"]');
    } catch {
      return ['fx_glow_ae'];
    }
  });

  const [configuringFx, setConfiguringFx] = useState<CatalogEffectItem | null>(
    existingEffect
      ? EFFECTS_CATALOG.find((e) => e.effectType === existingEffect.effectType) || null
      : null
  );
  const [intensity, setIntensity] = useState(existingEffect?.intensity ?? 75);
  const [frequency, setFrequency] = useState(existingEffect?.frequency ?? 50);
  const [angle, setAngle] = useState(existingEffect?.angle ?? 0);
  const [applyToAll, setApplyToAll] = useState(existingEffect?.applyToAll ?? true);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const next = favorites.includes(id)
      ? favorites.filter((x) => x !== id)
      : [...favorites, id];
    setFavorites(next);
    localStorage.setItem('cherry_fav_fx', JSON.stringify(next));
  };

  const filteredEffects = EFFECTS_CATALOG.filter((fx) => {
    if (sourceFilter !== 'All' && fx.source !== sourceFilter) return false;
    if (selectedCategory === 'My effects') {
      if (!favorites.includes(fx.id)) return false;
    } else if (selectedCategory && fx.category !== selectedCategory) {
      return false;
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        fx.name.toLowerCase().includes(q) ||
        fx.category.toLowerCase().includes(q) ||
        fx.source.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const showCategoryGrid =
    !selectedCategory && !query.trim() && sourceFilter === 'All' && !configuringFx;

  const openEffectConfig = (item: CatalogEffectItem) => {
    setConfiguringFx(item);
    setIntensity(item.defaultIntensity);
    setFrequency(item.defaultFrequency);
    setAngle(item.defaultAngle);
  };

  const handleApply = () => {
    if (!configuringFx) return;
    onApply({
      id: existingEffect?.id || uid('fx'),
      name: configuringFx.name,
      category: configuringFx.category,
      source: configuringFx.source,
      effectType: configuringFx.effectType,
      startTime: existingEffect?.startTime ?? currentTime,
      duration: existingEffect?.duration ?? 4,
      intensity,
      frequency,
      angle,
      applyToAll,
      visible: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#131420] flex flex-col overflow-hidden">
      {/* Header matching Screenshot 5 & 6 */}
      <header className="px-4 py-3 flex items-center justify-between border-b border-white/8 shrink-0">
        {searchOpen ? (
          <div className="flex items-center gap-2 w-full">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Glow, Blur, RGB, Magic Bullet..."
              className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              className="w-9 h-9 flex items-center justify-center text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                if (configuringFx) setConfiguringFx(null);
                else if (selectedCategory) setSelectedCategory(null);
                else onClose();
              }}
              className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
              aria-label="Close or Back"
            >
              {configuringFx || selectedCategory ? (
                <ArrowLeft className="w-5 h-5" />
              ) : (
                <X className="w-5 h-5" />
              )}
            </button>

            <div className="text-center">
              <h2 className="font-display text-base font-semibold text-white">
                {configuringFx
                  ? configuringFx.name
                  : selectedCategory
                  ? selectedCategory
                  : 'Effects browser'}
              </h2>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {EFFECTS_CATALOG.length} GPU effects
              </p>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setConfiguringFx(null);
                  setSelectedCategory(
                    selectedCategory === 'My effects' ? null : 'My effects'
                  );
                }}
                className={`w-10 h-10 flex items-center justify-center rounded-xl cursor-pointer ${
                  selectedCategory === 'My effects'
                    ? 'text-amber-400 bg-amber-400/15'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
                aria-label="Favorites"
              >
                <Star className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-200 hover:bg-white/10 cursor-pointer"
                aria-label="Search effects"
              >
                <Search className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </header>

      {/* Source Filter Chips (All, After Effects, Alight Motion, CapCut, Nodevideo) */}
      {!configuringFx && (
        <div className="px-3 py-2.5 flex items-center gap-2 overflow-x-auto border-b border-white/6 shrink-0">
          {(
            [
              { id: 'All', count: EFFECTS_CATALOG.length, dot: '' },
              { id: 'After Effects', count: 10, dot: 'bg-[#7C5CFF]' },
              { id: 'Alight Motion', count: 13, dot: 'bg-[#00E676]' },
              { id: 'CapCut', count: 9, dot: 'bg-cyan-400' },
              { id: 'Nodevideo', count: 5, dot: 'bg-pink-400' },
            ] as const
          ).map((chip) => {
            const active = sourceFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSourceFilter(chip.id)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#7C5CFF] text-white shadow-md shadow-[#7C5CFF]/25'
                    : 'bg-[#1F2133] text-slate-200 hover:bg-[#282B42]'
                }`}
              >
                {chip.dot && !active && (
                  <span className={`w-2 h-2 rounded-full ${chip.dot}`} />
                )}
                <span>{chip.id}</span>
                <span className="text-[11px] opacity-80 tabular-nums">
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {configuringFx ? (
          <div className="max-w-md mx-auto space-y-5 pt-2">
            <div className="p-4 rounded-2xl bg-[#1C1E2E] border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#00E676]">
                  {configuringFx.source} · {configuringFx.category}
                </span>
                <button
                  type="button"
                  onClick={(e) => toggleFavorite(configuringFx.id, e)}
                  className="text-amber-400 cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      favorites.includes(configuringFx.id) ? 'fill-amber-400' : ''
                    }`}
                  />
                </button>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {configuringFx.description}
              </p>
            </div>

            <div className="space-y-4 p-4 rounded-2xl bg-[#1C1E2E] border border-white/10">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Intensity</span>
                  <span className="font-mono tabular-nums text-white">{intensity}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={intensity}
                  onChange={(e) => setIntensity(Number(e.target.value))}
                  className="cherry-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Frequency / Scale</span>
                  <span className="font-mono tabular-nums text-white">{frequency}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={frequency}
                  onChange={(e) => setFrequency(Number(e.target.value))}
                  className="cherry-slider w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Angle</span>
                  <span className="font-mono tabular-nums text-white">{angle}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={angle}
                  onChange={(e) => setAngle(Number(e.target.value))}
                  className="cherry-slider w-full"
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-300">Apply across full timeline</span>
                <button
                  type="button"
                  onClick={() => setApplyToAll(!applyToAll)}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    applyToAll ? 'bg-[#00E676]' : 'bg-white/20'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white transition-transform ${
                      applyToAll ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleApply}
              className="w-full h-12 rounded-2xl bg-[#00E676] hover:brightness-110 text-[#051B0E] font-bold text-sm cursor-pointer"
            >
              Add Effect to Timeline
            </button>
          </div>
        ) : showCategoryGrid ? (
          <div className="space-y-4">
            {/* Featured Glow (AE) Tile matching Screenshot 5 */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => openEffectConfig(EFFECTS_CATALOG[0])}
                className="flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#19162B] to-[#0B0C14] border border-white/15 flex items-center justify-center relative overflow-hidden shadow-lg">
                  <div className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-violet-500 text-white font-display font-bold text-xs shadow-[0_0_20px_#d946ef]">
                    NOVA
                  </div>
                </div>
                <span className="text-[11px] font-medium text-slate-200">
                  Glow (AE)
                </span>
              </button>
            </div>

            {/* 2-Column Category Grid matching Screenshot 5 & 6 */}
            <div className="grid grid-cols-2 gap-2.5">
              {EFFECT_CATEGORIES.map((cat) => {
                const realCount =
                  cat.id === 'My effects'
                    ? favorites.length
                    : EFFECTS_CATALOG.filter((e) => e.category === cat.id).length;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`relative h-20 rounded-xl overflow-hidden border border-white/10 bg-gradient-to-br ${cat.gradientClass} flex items-center justify-center px-3 text-center group cursor-pointer`}
                  >
                    {cat.bgImage && (
                      <img
                        src={cat.bgImage}
                        alt={cat.title}
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:scale-105 transition-transform"
                      />
                    )}
                    <div className="relative z-10">
                      <span className="font-display text-sm font-bold text-white drop-shadow">
                        {cat.title}
                      </span>
                    </div>
                    <span className="relative z-10 absolute bottom-1.5 right-2.5 text-[11px] font-medium text-white/80 tabular-nums">
                      {realCount > 0 ? realCount : cat.countBadge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredEffects.length === 0 ? (
              <p className="col-span-full text-center text-xs text-slate-400 py-10">
                No effects match this filter.
              </p>
            ) : (
              filteredEffects.map((item) => {
                const isFav = favorites.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openEffectConfig(item)}
                    className="p-3.5 rounded-2xl bg-[#1C1E2E] hover:bg-[#24273C] border border-white/10 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#7C5CFF]/20 text-[#9B82FF] flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {item.source} · {item.description}
                        </p>
                      </div>
                    </div>

                    <span
                      onClick={(e) => toggleFavorite(item.id, e)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center hover:bg-white/10 shrink-0"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-500'
                        }`}
                      />
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>

      {!configuringFx && (
        <footer className="px-4 py-2.5 border-t border-white/8 text-center text-[11px] text-slate-400 shrink-0">
          {EFFECTS_CATALOG.length} active GPU effects · Tap ★ to save favorites
        </footer>
      )}
    </div>
  );
};
