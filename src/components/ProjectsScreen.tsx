import React, { useState } from 'react';
import {
  Copy,
  Film,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { VideoProject } from '../types/editor';
import { formatTimecode } from '../utils/audioSynth';
import { GENERATED_IMAGES, getProjectDuration } from '../utils/sampleMedia';

interface ProjectsScreenProps {
  projects: VideoProject[];
  onOpenProject: (project: VideoProject) => void;
  onNewProject: () => void;
  onRenameProject: (id: string, newTitle: string) => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
}

export const ProjectsScreen: React.FC<ProjectsScreenProps> = ({
  projects,
  onOpenProject,
  onNewProject,
  onRenameProject,
  onDuplicateProject,
  onDeleteProject,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');

  const filtered = projects.filter((p) =>
    p.title.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Header */}
      <header className="px-4 pt-3 pb-2 flex items-center justify-between border-b border-white/8 shrink-0">
        {searchOpen ? (
          <div className="flex items-center gap-2 w-full">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSearchOpen(false);
              }}
              className="w-10 h-10 flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <>
            <h1 className="font-display text-lg font-semibold text-white">
              My Projects
            </h1>
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search Projects"
              className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-white/10 text-slate-200 cursor-pointer"
            >
              <Search className="w-5 h-5" />
            </button>
          </>
        )}
      </header>

      {/* Project List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {filtered.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/5 flex items-center justify-center text-slate-400">
              <Film className="w-7 h-7" />
            </div>
            <p className="text-sm font-medium text-slate-300">
              No projects found
            </p>
            <p className="text-xs text-slate-500">
              Tap New Project below to import media and start editing.
            </p>
          </div>
        ) : (
          filtered.map((proj) => {
            const dur = getProjectDuration(proj);
            const isRenaming = editingId === proj.id;
            return (
              <div
                key={proj.id}
                className="relative flex items-center gap-3 p-2.5 rounded-2xl bg-[#13131C] border border-white/8 hover:border-white/20 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(proj)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <div className="w-20 h-14 rounded-xl overflow-hidden bg-black/50 shrink-0 border border-white/10">
                    <img
                      src={proj.thumbnailUrl || GENERATED_IMAGES.cherryHero}
                      alt={proj.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    {isRenaming ? (
                      <input
                        type="text"
                        value={draftTitle}
                        autoFocus
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onBlur={() => {
                          if (draftTitle.trim()) {
                            onRenameProject(proj.id, draftTitle.trim());
                          }
                          setEditingId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (draftTitle.trim()) {
                              onRenameProject(proj.id, draftTitle.trim());
                            }
                            setEditingId(null);
                          }
                        }}
                        className="w-full bg-[#1C1C28] px-2 py-1 rounded-lg text-sm text-white outline-none border border-[#FF1744]"
                      />
                    ) : (
                      <h3 className="text-sm font-semibold text-white truncate">
                        {proj.title}
                      </h3>
                    )}
                    <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {formatTimecode(dur)} · {proj.resolution} · {proj.aspectRatio}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setMenuOpenId(menuOpenId === proj.id ? null : proj.id)
                  }
                  aria-label="Project options"
                  className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 shrink-0 cursor-pointer"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {menuOpenId === proj.id && (
                  <div className="absolute right-3 top-14 z-30 w-40 rounded-xl bg-[#1C1C28] border border-white/15 shadow-2xl py-1 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => {
                        setDraftTitle(proj.title);
                        setEditingId(proj.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full px-3 py-2.5 text-left text-xs text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Rename</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDuplicateProject(proj.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full px-3 py-2.5 text-left text-xs text-slate-200 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteProject(proj.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full px-3 py-2.5 text-left text-xs text-rose-400 hover:bg-rose-500/15 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom Sticky CTA */}
      <div className="p-4 pt-2 shrink-0 bg-gradient-to-t from-[#08080D] via-[#08080D] to-transparent">
        <button
          type="button"
          onClick={onNewProject}
          className="w-full h-12 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF1744]/25 cursor-pointer"
        >
          <Plus className="w-5 h-5" />
          <span>New Project</span>
        </button>
      </div>
    </div>
  );
};
