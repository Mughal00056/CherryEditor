import React, { useCallback, useEffect, useState } from 'react';
import {
  Film,
  Maximize,
  Smartphone,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  AppScreen,
  AppSettings,
  AspectRatio,
  MediaAsset,
  VideoProject,
} from './types/editor';
import { ExportResult } from './engine/ffmpegExporter';
import {
  buildTemplateProject,
  createAudioClipFromAsset,
  createClipFromAsset,
  EDITOR_TEMPLATES,
  getSampleAudioAssets,
  SAMPLE_VISUAL_ASSETS,
  uid,
} from './utils/sampleMedia';
import {
  deleteProjectFromDB,
  getAllProjects,
  getAllUserMediaAssets,
  loadSettings,
  saveProjectToDB,
  saveSettings,
} from './utils/storage';
import { BottomNav } from './components/BottomNav';
import { HomeScreen } from './components/HomeScreen';
import { ProjectsScreen } from './components/ProjectsScreen';
import { ExploreScreen } from './components/ExploreScreen';
import { MeScreen } from './components/MeScreen';
import { ImportMediaScreen } from './components/ImportMediaScreen';
import { EditorWorkspace } from './components/EditorWorkspace';
import { ExportScreen } from './components/ExportScreen';
import { ExportCompleteScreen } from './components/ExportCompleteScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { ShortcutsScreen } from './components/ShortcutsScreen';
import { CameraModal } from './components/CameraModal';
import { CherryLogo } from './components/CherryLogo';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [previousScreen, setPreviousScreen] = useState<AppScreen>('home');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [projects, setProjects] = useState<VideoProject[]>([]);
  const [activeProject, setActiveProject] = useState<VideoProject | null>(null);
  const [historyPast, setHistoryPast] = useState<VideoProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<VideoProject[]>([]);

  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>(SAMPLE_VISUAL_ASSETS);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [desktopExpanded, setDesktopExpanded] = useState(false);

  // Bootstrap media & projects from IndexedDB
  useEffect(() => {
    let alive = true;
    (async () => {
      const [audioSamples, userAssets, savedProjects] = await Promise.all([
        getSampleAudioAssets(),
        getAllUserMediaAssets(),
        getAllProjects(),
      ]);
      if (!alive) return;

      setMediaAssets([...userAssets, ...SAMPLE_VISUAL_ASSETS, ...audioSamples]);

      if (savedProjects.length > 0) {
        setProjects(savedProjects);
      } else {
        // Seed initial starter projects matching the Cherry Editor showcase
        const [p1, p2, p3] = await Promise.all([
          buildTemplateProject('tpl_crimson_anime'),
          buildTemplateProject('tpl_neon_cyber'),
          buildTemplateProject('tpl_travel_vlog'),
        ]);
        p1.title = 'My Edit Project';
        p2.title = 'Anime Edit';
        p3.title = 'Travel Vlog';
        const seeded = [p1, p2, p3];
        for (const p of seeded) {
          await saveProjectToDB(p);
        }
        if (alive) setProjects(seeded);
      }
    })();

    return () => {
      alive = false;
    };
  }, []);

  const navigateTo = useCallback(
    (next: AppScreen) => {
      setPreviousScreen(screen);
      setScreen(next);
    },
    [screen]
  );

  const openProjectInEditor = useCallback((proj: VideoProject) => {
    setActiveProject(proj);
    setHistoryPast([]);
    setHistoryFuture([]);
    setScreen('editor');
  }, []);

  const handleProjectChange = useCallback(
    (next: VideoProject, recordHistory = true) => {
      setActiveProject((prev) => {
        if (recordHistory && prev) {
          setHistoryPast((past) => [...past.slice(-24), prev]);
          setHistoryFuture([]);
        }
        return next;
      });
      setProjects((list) =>
        list.map((p) => (p.id === next.id ? { ...next, updatedAt: Date.now() } : p))
      );
      if (settings.autoSave) {
        saveProjectToDB(next);
      }
    },
    [settings.autoSave]
  );

  const handleUndo = useCallback(() => {
    if (historyPast.length === 0 || !activeProject) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [activeProject, ...f]);
    setActiveProject(prev);
    if (settings.autoSave) saveProjectToDB(prev);
  }, [historyPast, activeProject, settings.autoSave]);

  const handleRedo = useCallback(() => {
    if (historyFuture.length === 0 || !activeProject) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, activeProject]);
    setActiveProject(next);
    if (settings.autoSave) saveProjectToDB(next);
  }, [historyFuture, activeProject, settings.autoSave]);

  const handleImportSelected = async (
    selected: MediaAsset[],
    aspectRatio: AspectRatio
  ) => {
    const visuals = selected.filter((m) => m.type !== 'audio');
    const audios = selected.filter((m) => m.type === 'audio');

    let cursor = 0;
    const clips = visuals.map((v) => {
      const c = createClipFromAsset(v, cursor, 'main');
      cursor += c.duration;
      return c;
    });

    // If user only imported audio, pair it with the hero visual so the timeline is immediately playable
    if (clips.length === 0) {
      clips.push(createClipFromAsset(SAMPLE_VISUAL_ASSETS[0], 0, 'main'));
    }

    const audioClips = audios.map((a) => createAudioClipFromAsset(a, 0));

    const newProj: VideoProject = {
      id: uid('proj'),
      title: `Edit ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      aspectRatio,
      resolution: settings.defaultResolution,
      fps: settings.defaultFps,
      clips,
      audioClips,
      textLayers: [],
      stickerLayers: [],
      effectLayers: [],
      thumbnailUrl: clips[0].thumbnailUrl || clips[0].src,
      updatedAt: Date.now(),
    };

    await saveProjectToDB(newProj);
    setProjects((prev) => [newProj, ...prev]);
    openProjectInEditor(newProj);
  };

  const handleSelectTemplate = async (templateId: string) => {
    const proj = await buildTemplateProject(templateId);
    await saveProjectToDB(proj);
    setProjects((prev) => [proj, ...prev]);
    openProjectInEditor(proj);
  };

  const handleApplyAiPreset = async () => {
    const proj = await buildTemplateProject('tpl_crimson_anime');
    proj.title = 'AI Effects Edit';
    await saveProjectToDB(proj);
    setProjects((prev) => [proj, ...prev]);
    openProjectInEditor(proj);
  };

  const handleCameraCaptured = async (asset: MediaAsset) => {
    setMediaAssets((prev) => [asset, ...prev]);
    setCameraOpen(false);
    await handleImportSelected([asset], '9:16');
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleRenameProject = async (id: string, title: string) => {
    setProjects((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const updated = { ...p, title, updatedAt: Date.now() };
          saveProjectToDB(updated);
          return updated;
        }
        return p;
      })
    );
  };

  const handleDuplicateProject = async (id: string) => {
    const orig = projects.find((p) => p.id === id);
    if (!orig) return;
    const copy: VideoProject = {
      ...orig,
      id: uid('proj'),
      title: `${orig.title} (Copy)`,
      updatedAt: Date.now(),
    };
    await saveProjectToDB(copy);
    setProjects((prev) => [copy, ...prev]);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProjectFromDB(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  const showBottomNav =
    screen === 'home' ||
    screen === 'projects' ||
    screen === 'explore' ||
    screen === 'me';

  const renderAndroidContent = () => (
    <>
      {screen === 'home' && (
        <HomeScreen
          onNavigate={navigateTo}
          onStartNewProject={() => navigateTo('import')}
          onOpenCamera={() => setCameraOpen(true)}
          onApplyAiPreset={handleApplyAiPreset}
          onSelectTemplate={handleSelectTemplate}
        />
      )}

      {screen === 'projects' && (
        <ProjectsScreen
          projects={projects}
          onOpenProject={openProjectInEditor}
          onNewProject={() => navigateTo('import')}
          onRenameProject={handleRenameProject}
          onDuplicateProject={handleDuplicateProject}
          onDeleteProject={handleDeleteProject}
        />
      )}

      {screen === 'explore' && (
        <ExploreScreen onSelectTemplate={handleSelectTemplate} />
      )}

      {screen === 'me' && (
        <MeScreen
          projectCount={projects.length}
          onNavigate={navigateTo}
          onStartEditing={() => navigateTo('import')}
        />
      )}

      {screen === 'import' && (
        <ImportMediaScreen
          mediaAssets={mediaAssets}
          onBack={() => setScreen('home')}
          onAddUserAssets={(created) =>
            setMediaAssets((prev) => [...created, ...prev])
          }
          onImportSelected={handleImportSelected}
        />
      )}

      {screen === 'editor' && activeProject && (
        <EditorWorkspace
          project={activeProject}
          mediaAssets={mediaAssets}
          onChangeProject={handleProjectChange}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={historyPast.length > 0}
          canRedo={historyFuture.length > 0}
          onBack={() => {
            if (activeProject) saveProjectToDB(activeProject);
            setScreen('home');
          }}
          onOpenExport={() => setScreen('export')}
        />
      )}

      {screen === 'export' && activeProject && (
        <ExportScreen
          project={activeProject}
          onBack={() => setScreen('editor')}
          onExportDone={(res) => {
            setExportResult(res);
            setScreen('exportComplete');
          }}
        />
      )}

      {screen === 'exportComplete' && exportResult && activeProject && (
        <ExportCompleteScreen
          result={exportResult}
          thumbnailUrl={activeProject.thumbnailUrl}
          onDone={() => setScreen('home')}
          onBackToEditor={() => setScreen('editor')}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onNavigate={navigateTo}
          onBack={() =>
            setScreen(previousScreen === 'settings' ? 'home' : previousScreen)
          }
        />
      )}

      {screen === 'shortcuts' && (
        <ShortcutsScreen
          onBack={() =>
            setScreen(previousScreen === 'shortcuts' ? 'home' : previousScreen)
          }
        />
      )}

      {showBottomNav && (
        <BottomNav activeScreen={screen} onNavigate={setScreen} />
      )}
    </>
  );

  return (
    <div className="min-h-[100dvh] w-full bg-[#050508] text-white flex flex-col md:flex-row">
      {/* Desktop Studio Sidebar (hidden on mobile Android viewports so Android UI is 100% pure) */}
      {!desktopExpanded && (
        <aside className="hidden lg:flex w-72 xl:w-80 shrink-0 border-r border-white/8 bg-[#09090F] p-5 flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <CherryLogo size="md" showText />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">
                Workspace Mode
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDesktopExpanded(false)}
                  className="py-2 px-3 rounded-xl bg-[#FF1744] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Android UI</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDesktopExpanded(true)}
                  className="py-2 px-3 rounded-xl bg-white/8 hover:bg-white/12 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Maximize className="w-3.5 h-3.5" />
                  <span>Full Studio</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">
                Quick Launch
              </p>
              <button
                type="button"
                onClick={() => navigateTo('import')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/8 hover:bg-white/12 text-left text-xs font-medium text-white flex items-center gap-2.5 cursor-pointer"
              >
                <Upload className="w-4 h-4 text-[#FF2E5B]" />
                <span>Import Media Files</span>
              </button>
              <button
                type="button"
                onClick={() => navigateTo('projects')}
                className="w-full py-2.5 px-3.5 rounded-xl bg-white/8 hover:bg-white/12 text-left text-xs font-medium text-white flex items-center gap-2.5 cursor-pointer"
              >
                <Film className="w-4 h-4 text-slate-300" />
                <span>Saved Drafts ({projects.length})</span>
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400">
                One-Tap Templates
              </p>
              <div className="space-y-2">
                {EDITOR_TEMPLATES.slice(0, 3).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className="w-full p-2 rounded-xl bg-[#12121B] hover:bg-[#191926] border border-white/8 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <img
                      src={tpl.thumbnailUrl}
                      alt={tpl.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">
                        {tpl.title}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {tpl.durationLabel} · {tpl.aspectRatio}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 text-[11px] text-slate-400 space-y-1">
            <p className="font-medium text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FF2E5B]" />
              <span>WebGL + FFmpeg.wasm Engine</span>
            </p>
            <p>Alight Motion curves, keyframing, GLSL shaders & MP4 export.</p>
          </div>
        </aside>
      )}

      {/* Main Mobile / Android Viewport Stage */}
      <main className="flex-1 flex flex-col items-center justify-center relative md:p-4 overflow-hidden">
        {desktopExpanded && (
          <button
            type="button"
            onClick={() => setDesktopExpanded(false)}
            className="hidden md:flex fixed top-3 right-3 z-50 px-3 py-1.5 rounded-xl bg-[#1A1A26] border border-white/15 text-xs font-medium text-white items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#FF2E5B]" />
            <span>Android Frame</span>
          </button>
        )}

        <div
          className={
            desktopExpanded
              ? 'w-full h-[100dvh] md:h-[calc(100dvh-2rem)] md:rounded-3xl md:border md:border-white/12 bg-[#08080D] flex flex-col overflow-hidden shadow-2xl'
              : 'w-full h-[100dvh] md:w-[412px] md:h-[844px] md:max-h-[calc(100dvh-2rem)] md:rounded-[38px] md:border-[3px] md:border-[#242432] bg-[#08080D] flex flex-col overflow-hidden md:shadow-[0_24px_80px_rgba(244,31,82,0.14)]'
          }
        >
          {renderAndroidContent()}
        </div>
      </main>

      {/* Right Desktop Inspector (only on xl screens when in Android UI mode) */}
      {!desktopExpanded && (
        <aside className="hidden xl:flex w-72 shrink-0 border-l border-white/8 bg-[#09090F] p-5 flex-col justify-between">
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Pro Engine Capabilities
              </h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Every edit previews in real time on a GPU WebGL shader pipeline and renders via FFmpeg.wasm.
              </p>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-[#12121B] border border-white/8 space-y-1">
                <p className="font-semibold text-white">Alight Motion Curves</p>
                <p className="text-slate-400 leading-relaxed">
                  Select any clip, text, or sticker and tap Keyframe or Curve to animate X, Y, Scale, Rotation, Opacity with draggable Bezier easing.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#12121B] border border-white/8 space-y-1">
                <p className="font-semibold text-white">CapCut Multi-Track</p>
                <p className="text-slate-400 leading-relaxed">
                  Split at playhead (S), trim handles, transition badges between clips, velocity ramps, vector masks & Chroma Key.
                </p>
              </div>
              <div className="p-3 rounded-2xl bg-[#12121B] border border-white/8 space-y-1">
                <p className="font-semibold text-white">GLSL Shaders & Audio</p>
                <p className="text-slate-400 leading-relaxed">
                  Glow, Shake, RGB Split, Neon Edge, VHS, Dreamy halation, plus real microphone Voiceover & offline WAV audio muxing.
                </p>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            Active Project: <span className="text-slate-200 font-medium">{activeProject?.title || 'Home'}</span>
          </div>
        </aside>
      )}

      {cameraOpen && (
        <CameraModal
          onClose={() => setCameraOpen(false)}
          onCaptured={handleCameraCaptured}
        />
      )}
    </div>
  );
}
