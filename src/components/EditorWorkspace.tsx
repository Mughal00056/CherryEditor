import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Copy,
  Diamond,
  Film,
  Layers,
  Maximize2,
  Minimize2,
  Music,
  Palette,
  Pause,
  Play,
  Plus,
  Redo2,
  Scissors,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Sticker,
  Trash2,
  Type,
  Undo2,
  Wand2,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ActiveSheet,
  AspectRatio,
  AudioClip,
  EffectLayer,
  ExportResolution,
  MediaAsset,
  SelectionTarget,
  StickerLayer,
  TextLayer,
  VideoClip,
  VideoProject,
} from '../types/editor';
import { WebGLCompositor } from '../engine/webglCompositor';
import { formatTimecode } from '../utils/audioSynth';
import {
  createClipFromAsset,
  DEFAULT_FILTER,
  getDimensionsForProject,
  getProjectDuration,
  uid,
} from '../utils/sampleMedia';
import { EffectsSheet } from './sheets/EffectsSheet';
import { TransitionsSheet } from './sheets/TransitionsSheet';
import { TextSheet } from './sheets/TextSheet';
import { StickersSheet } from './sheets/StickersSheet';
import { FiltersSheet } from './sheets/FiltersSheet';
import { AudioSheet } from './sheets/AudioSheet';
import { KeyframeCurveSheet } from './sheets/KeyframeCurveSheet';

interface EditorWorkspaceProps {
  project: VideoProject;
  mediaAssets: MediaAsset[];
  onChangeProject: (next: VideoProject, recordHistory?: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onBack: () => void;
  onOpenExport: () => void;
}

export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  project,
  mediaAssets,
  onChangeProject,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  onBack,
  onOpenExport,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const compositorRef = useRef<WebGLCompositor | null>(null);
  const timelineScrollRef = useRef<HTMLDivElement>(null);
  const overlayFileRef = useRef<HTMLInputElement>(null);
  const audioPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [pxPerSec, setPxPerSec] = useState(44);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
  const [keyframeInitialTab, setKeyframeInitialTab] = useState<
    'transform' | 'curve' | 'speed' | 'mask'
  >('transform');
  const [selection, setSelection] = useState<SelectionTarget>(
    project.clips[0] ? { kind: 'clip', id: project.clips[0].id } : null
  );
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [scrubbingPlayhead, setScrubbingPlayhead] = useState(false);

  const totalDuration = useMemo(() => getProjectDuration(project), [project]);

  const previewDims = useMemo(
    () => getDimensionsForProject(project.aspectRatio, '720P', 0.65),
    [project.aspectRatio]
  );

  // Initialize WebGL Compositor & preload media
  useEffect(() => {
    if (!canvasRef.current) return;
    const comp = new WebGLCompositor(canvasRef.current);
    compositorRef.current = comp;
    comp.preloadProjectMedia(project).then(() => {
      comp.renderFrame(project, currentTime, previewDims.width, previewDims.height);
    });
  }, []);

  useEffect(() => {
    compositorRef.current?.preloadProjectMedia(project);
  }, [project.clips, project.stickerLayers]);

  // Render current frame whenever project, time, or dimensions change
  useEffect(() => {
    const comp = compositorRef.current;
    if (!comp) return;
    comp.syncVideosLive(project, currentTime, isPlaying);
    comp.renderFrame(project, currentTime, previewDims.width, previewDims.height);
  }, [project, currentTime, isPlaying, previewDims]);

  // Playback loop (60fps requestAnimationFrame)
  useEffect(() => {
    if (!isPlaying) return;
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      setCurrentTime((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          return 0;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, totalDuration]);

  // Sync HTMLAudioElements during playback
  useEffect(() => {
    const pool = audioPoolRef.current;
    const activeIds = new Set(project.audioClips.map((a) => a.id));

    for (const [id, el] of pool.entries()) {
      if (!activeIds.has(id)) {
        el.pause();
        pool.delete(id);
      }
    }

    for (const clip of project.audioClips) {
      let el = pool.get(clip.id);
      if (!el || el.src !== clip.src) {
        el = new Audio(clip.src);
        el.preload = 'auto';
        pool.set(clip.id, el);
      }

      const within =
        isPlaying &&
        !clip.muted &&
        currentTime >= clip.startTime &&
        currentTime <= clip.startTime + clip.duration;

      if (within) {
        const localT = currentTime - clip.startTime + clip.trimStart;
        let vol = Math.min(1, Math.max(0, clip.volume / 100));
        if (clip.fadeIn > 0 && currentTime - clip.startTime < clip.fadeIn) {
          vol *= (currentTime - clip.startTime) / clip.fadeIn;
        }
        if (
          clip.fadeOut > 0 &&
          clip.startTime + clip.duration - currentTime < clip.fadeOut
        ) {
          vol *= (clip.startTime + clip.duration - currentTime) / clip.fadeOut;
        }
        el.volume = Math.min(1, Math.max(0, vol));

        if (Math.abs(el.currentTime - localT) > 0.35) {
          el.currentTime = Math.max(0, localT);
        }
        if (el.paused) {
          el.play().catch(() => {});
        }
      } else {
        if (!el.paused) el.pause();
      }
    }
  }, [isPlaying, currentTime, project.audioClips]);

  useEffect(() => {
    return () => {
      for (const el of audioPoolRef.current.values()) {
        el.pause();
      }
    };
  }, []);

  // Selected entity helpers
  const selectedClip =
    selection?.kind === 'clip'
      ? project.clips.find((c) => c.id === selection.id) || null
      : null;
  const selectedText =
    selection?.kind === 'text'
      ? project.textLayers.find((t) => t.id === selection.id) || null
      : null;
  const selectedSticker =
    selection?.kind === 'sticker'
      ? project.stickerLayers.find((s) => s.id === selection.id) || null
      : null;
  const selectedEffect =
    selection?.kind === 'effect'
      ? project.effectLayers.find((e) => e.id === selection.id) || null
      : null;
  const selectedAudio =
    selection?.kind === 'audio'
      ? project.audioClips.find((a) => a.id === selection.id) || null
      : null;

  const activeMainClipAtPlayhead = useMemo(() => {
    return (
      selectedClip ||
      project.clips.find(
        (c) => currentTime >= c.startTime && currentTime <= c.startTime + c.duration
      ) ||
      project.clips[0] ||
      null
    );
  }, [selectedClip, project.clips, currentTime]);

  // Split selected or active clip at playhead
  const handleSplitAtPlayhead = useCallback(() => {
    const target = selectedClip || activeMainClipAtPlayhead;
    if (!target) return;
    if (
      currentTime <= target.startTime + 0.25 ||
      currentTime >= target.startTime + target.duration - 0.25
    ) {
      return;
    }

    const leftDur = Number((currentTime - target.startTime).toFixed(2));
    const rightDur = Number((target.duration - leftDur).toFixed(2));

    const leftClip: VideoClip = {
      ...target,
      duration: leftDur,
    };
    const rightClip: VideoClip = {
      ...target,
      id: uid('clip'),
      startTime: Number(currentTime.toFixed(2)),
      duration: rightDur,
      trimStart: target.trimStart + leftDur * target.speed,
      keyframes: [],
    };

    const nextClips = project.clips.flatMap((c) =>
      c.id === target.id ? [leftClip, rightClip] : [c]
    );
    onChangeProject({ ...project, clips: nextClips }, true);
    setSelection({ kind: 'clip', id: rightClip.id });
  }, [selectedClip, activeMainClipAtPlayhead, currentTime, project, onChangeProject]);

  const handleDeleteSelected = useCallback(() => {
    if (!selection) return;
    if (selection.kind === 'clip') {
      if (project.clips.length <= 1) return;
      const remaining = project.clips.filter((c) => c.id !== selection.id);
      // Repack main track sequentially
      let cursor = 0;
      const repacked = remaining.map((c) => {
        if (c.track === 'main') {
          const updated = { ...c, startTime: cursor };
          cursor += updated.duration;
          return updated;
        }
        return c;
      });
      onChangeProject({ ...project, clips: repacked }, true);
    } else if (selection.kind === 'text') {
      onChangeProject(
        {
          ...project,
          textLayers: project.textLayers.filter((t) => t.id !== selection.id),
        },
        true
      );
    } else if (selection.kind === 'sticker') {
      onChangeProject(
        {
          ...project,
          stickerLayers: project.stickerLayers.filter((s) => s.id !== selection.id),
        },
        true
      );
    } else if (selection.kind === 'effect') {
      onChangeProject(
        {
          ...project,
          effectLayers: project.effectLayers.filter((e) => e.id !== selection.id),
        },
        true
      );
    } else if (selection.kind === 'audio') {
      onChangeProject(
        {
          ...project,
          audioClips: project.audioClips.filter((a) => a.id !== selection.id),
        },
        true
      );
    }
    setSelection(null);
  }, [selection, project, onChangeProject]);

  const handleDuplicateSelected = () => {
    if (!selection) return;
    if (selection.kind === 'clip' && selectedClip) {
      const clone: VideoClip = {
        ...selectedClip,
        id: uid('clip'),
        startTime: selectedClip.startTime + selectedClip.duration,
      };
      onChangeProject({ ...project, clips: [...project.clips, clone] }, true);
      setSelection({ kind: 'clip', id: clone.id });
    } else if (selection.kind === 'text' && selectedText) {
      const clone: TextLayer = {
        ...selectedText,
        id: uid('txt'),
        startTime: selectedText.startTime + 0.5,
      };
      onChangeProject(
        { ...project, textLayers: [...project.textLayers, clone] },
        true
      );
      setSelection({ kind: 'text', id: clone.id });
    }
  };

  // Global keyboard shortcuts matching ShortcutsScreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        onRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        onUndo();
      } else if (e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSplitAtPlayhead();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeleteSelected();
      } else if (e.key === 'Home') {
        e.preventDefault();
        setCurrentTime(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onUndo, onRedo, handleSplitAtPlayhead, handleDeleteSelected]);

  // Direct Canvas Pointer Drag to move Text / Sticker / Clip transform X,Y!
  const canvasDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    initTx: number;
    initTy: number;
  }>({ active: false, startX: 0, startY: 0, initTx: 0, initTy: 0 });

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!selection) return;
    let initTx = 0;
    let initTy = 0;
    if (selectedText) {
      initTx = selectedText.transform.x;
      initTy = selectedText.transform.y;
    } else if (selectedSticker) {
      initTx = selectedSticker.transform.x;
      initTy = selectedSticker.transform.y;
    } else if (selectedClip) {
      initTx = selectedClip.transform.x;
      initTy = selectedClip.transform.y;
    } else {
      return;
    }

    canvasDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      initTx,
      initTy,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasDragRef.current.active || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = ((e.clientX - canvasDragRef.current.startX) / (rect.width / 2));
    const dy = ((e.clientY - canvasDragRef.current.startY) / (rect.height / 2));
    const nx = Math.min(1, Math.max(-1, Number((canvasDragRef.current.initTx + dx).toFixed(3))));
    const ny = Math.min(1, Math.max(-1, Number((canvasDragRef.current.initTy + dy).toFixed(3))));

    if (selectedText) {
      onChangeProject(
        {
          ...project,
          textLayers: project.textLayers.map((t) =>
            t.id === selectedText.id
              ? { ...t, transform: { ...t.transform, x: nx, y: ny } }
              : t
          ),
        },
        false
      );
    } else if (selectedSticker) {
      onChangeProject(
        {
          ...project,
          stickerLayers: project.stickerLayers.map((s) =>
            s.id === selectedSticker.id
              ? { ...s, transform: { ...s.transform, x: nx, y: ny } }
              : s
          ),
        },
        false
      );
    } else if (selectedClip) {
      onChangeProject(
        {
          ...project,
          clips: project.clips.map((c) =>
            c.id === selectedClip.id
              ? { ...c, transform: { ...c.transform, x: nx, y: ny } }
              : c
          ),
        },
        false
      );
    }
  };

  const handleCanvasPointerUp = () => {
    canvasDragRef.current.active = false;
  };

  // Timeline scrubbing on ruler
  const updateTimeFromPointer = (clientX: number) => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left + el.scrollLeft - 16;
    const t = Math.min(totalDuration, Math.max(0, x / pxPerSec));
    setCurrentTime(Number(t.toFixed(2)));
  };

  // Add Overlay PIP clip from device
  const handleAddOverlayFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const isVid = file.type.startsWith('video/');
    const newClip = createClipFromAsset(
      {
        id: uid('ov'),
        name: file.name,
        type: isVid ? 'video' : 'image',
        src: url,
        thumbnailUrl: isVid ? '' : url,
        duration: 4,
      },
      currentTime,
      'overlay'
    );
    newClip.transform.scale = 0.45;
    onChangeProject({ ...project, clips: [...project.clips, newClip] }, true);
    setSelection({ kind: 'clip', id: newClip.id });
    e.target.value = '';
  };

  // Dragging timeline item start time or resizing duration
  const dragTimelineItem = (
    e: React.PointerEvent,
    kind: 'move' | 'trimRight',
    itemKind: 'clip' | 'text' | 'sticker' | 'effect' | 'audio',
    id: string,
    origStart: number,
    origDur: number
  ) => {
    e.stopPropagation();
    const startClientX = e.clientX;
    const onMove = (mv: PointerEvent) => {
      const dt = (mv.clientX - startClientX) / pxPerSec;
      if (kind === 'move') {
        const nextStart = Math.max(0, Number((origStart + dt).toFixed(2)));
        if (itemKind === 'text') {
          onChangeProject(
            {
              ...project,
              textLayers: project.textLayers.map((t) =>
                t.id === id ? { ...t, startTime: nextStart } : t
              ),
            },
            false
          );
        } else if (itemKind === 'sticker') {
          onChangeProject(
            {
              ...project,
              stickerLayers: project.stickerLayers.map((s) =>
                s.id === id ? { ...s, startTime: nextStart } : s
              ),
            },
            false
          );
        } else if (itemKind === 'effect') {
          onChangeProject(
            {
              ...project,
              effectLayers: project.effectLayers.map((fx) =>
                fx.id === id ? { ...fx, startTime: nextStart } : fx
              ),
            },
            false
          );
        } else if (itemKind === 'audio') {
          onChangeProject(
            {
              ...project,
              audioClips: project.audioClips.map((a) =>
                a.id === id ? { ...a, startTime: nextStart } : a
              ),
            },
            false
          );
        } else if (itemKind === 'clip') {
          onChangeProject(
            {
              ...project,
              clips: project.clips.map((c) =>
                c.id === id && c.track === 'overlay'
                  ? { ...c, startTime: nextStart }
                  : c
              ),
            },
            false
          );
        }
      } else {
        const nextDur = Math.max(0.5, Number((origDur + dt).toFixed(2)));
        if (itemKind === 'clip') {
          onChangeProject(
            {
              ...project,
              clips: project.clips.map((c) =>
                c.id === id ? { ...c, duration: nextDur } : c
              ),
            },
            false
          );
        } else if (itemKind === 'text') {
          onChangeProject(
            {
              ...project,
              textLayers: project.textLayers.map((t) =>
                t.id === id ? { ...t, duration: nextDur } : t
              ),
            },
            false
          );
        } else if (itemKind === 'effect') {
          onChangeProject(
            {
              ...project,
              effectLayers: project.effectLayers.map((fx) =>
                fx.id === id ? { ...fx, duration: nextDur } : fx
              ),
            },
            false
          );
        } else if (itemKind === 'audio') {
          onChangeProject(
            {
              ...project,
              audioClips: project.audioClips.map((a) =>
                a.id === id ? { ...a, duration: nextDur } : a
              ),
            },
            false
          );
        }
      }
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const mainClips = project.clips
    .filter((c) => c.track === 'main')
    .sort((a, b) => a.startTime - b.startTime);
  const overlayClips = project.clips.filter((c) => c.track === 'overlay');
  const timelineWidth = Math.max(360, Math.ceil((totalDuration + 2) * pxPerSec));

  const audioAssets = mediaAssets.filter((m) => m.type === 'audio');

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#08080D] relative select-none">
      {/* Top Bar */}
      <header className="px-2.5 py-2 flex items-center justify-between border-b border-white/8 shrink-0 bg-[#0B0B11]">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            aria-label="Undo"
            className="w-9 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 disabled:opacity-30 text-slate-200 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            aria-label="Redo"
            className="w-9 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 disabled:opacity-30 text-slate-200 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <select
            aria-label="Aspect Ratio"
            value={project.aspectRatio}
            onChange={(e) =>
              onChangeProject(
                { ...project, aspectRatio: e.target.value as AspectRatio },
                true
              )
            }
            className="bg-[#171724] border border-white/10 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-slate-200 outline-none cursor-pointer"
          >
            <option value="9:16">9:16</option>
            <option value="16:9">16:9</option>
            <option value="1:1">1:1</option>
            <option value="4:5">4:5</option>
          </select>

          <select
            aria-label="Project Resolution"
            value={project.resolution}
            onChange={(e) =>
              onChangeProject(
                { ...project, resolution: e.target.value as ExportResolution },
                true
              )
            }
            className="bg-[#171724] border border-white/10 rounded-xl px-2 py-1.5 text-[11px] font-semibold text-white outline-none cursor-pointer"
          >
            <option value="720P">720P</option>
            <option value="1080P">1080P</option>
            <option value="2K">2K</option>
            <option value="4K">4K</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onOpenExport();
            }}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#FF1744] to-[#E11D48] hover:brightness-110 text-xs font-semibold text-white shadow-md shadow-[#FF1744]/25 cursor-pointer"
          >
            Export
          </button>
        </div>
      </header>

      {/* WebGL Video Preview Stage */}
      <div
        className={`${
          fullscreenPreview
            ? 'fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4'
            : 'relative flex-1 min-h-[190px] bg-[#060609] flex items-center justify-center p-2 overflow-hidden'
        }`}
      >
        <div
          className="relative flex items-center justify-center max-h-full max-w-full rounded-xl overflow-hidden border border-white/10 shadow-2xl bg-black"
          style={{
            aspectRatio: project.aspectRatio.replace(':', '/'),
            height: fullscreenPreview ? '80vh' : '100%',
            maxWidth: '100%',
          }}
        >
          <canvas
            ref={canvasRef}
            width={previewDims.width}
            height={previewDims.height}
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={handleCanvasPointerUp}
            className="w-full h-full object-contain touch-none cursor-move"
          />

          {/* Selection hint overlay */}
          {(selectedText || selectedSticker) && !isPlaying && (
            <div className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 text-[10px] text-slate-200 border border-white/15">
              Drag canvas to position
            </div>
          )}
        </div>

        {fullscreenPreview && (
          <button
            type="button"
            onClick={() => setFullscreenPreview(false)}
            className="mt-4 px-4 py-2 rounded-xl bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            <span>Exit Fullscreen</span>
          </button>
        )}
      </div>

      {/* Transport & Timecode Bar */}
      <div className="px-3 py-1.5 bg-[#0D0D14] border-y border-white/8 flex items-center justify-between shrink-0">
        <div className="text-[11px] font-mono tabular-nums text-slate-300">
          <span className="text-white font-semibold">{formatTimecode(currentTime)}</span>
          <span className="text-slate-500"> / {formatTimecode(totalDuration)}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentTime(0)}
            aria-label="Jump to Start"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-white text-black hover:scale-105 active:scale-95 transition-transform cursor-pointer"
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-black" />
            ) : (
              <Play className="w-4 h-4 fill-black ml-0.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              setCurrentTime((t) => Math.min(totalDuration, Number((t + 0.5).toFixed(2))))
            }
            aria-label="Step Forward"
            className="w-9 h-9 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.max(20, z - 8))}
            aria-label="Zoom Out Timeline"
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPxPerSec((z) => Math.min(110, z + 8))}
            aria-label="Zoom In Timeline"
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-400 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setFullscreenPreview(true)}
            aria-label="Fullscreen Preview"
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Multi-Track Timeline */}
      <div
        ref={timelineScrollRef}
        className="h-[196px] overflow-x-auto overflow-y-auto bg-[#09090F] relative shrink-0"
      >
        <div
          className="relative min-h-full px-4 pt-1 pb-4"
          style={{ width: timelineWidth + 48 }}
        >
          {/* Time Ruler */}
          <div
            className="h-6 border-b border-white/10 relative cursor-pointer"
            onPointerDown={(e) => {
              setScrubbingPlayhead(true);
              updateTimeFromPointer(e.clientX);
            }}
            onPointerMove={(e) => {
              if (scrubbingPlayhead) updateTimeFromPointer(e.clientX);
            }}
            onPointerUp={() => setScrubbingPlayhead(false)}
          >
            {Array.from({ length: Math.ceil(totalDuration) + 2 }).map((_, sec) => (
              <div
                key={sec}
                className="absolute top-0 bottom-0 flex flex-col justify-end"
                style={{ left: sec * pxPerSec }}
              >
                <span className="text-[9px] font-mono tabular-nums text-slate-500 -translate-x-1/2">
                  {sec % 2 === 0 ? `${sec}s` : '·'}
                </span>
                <div className="w-px h-1.5 bg-white/15" />
              </div>
            ))}
          </div>

          {/* Playhead Needle */}
          <div
            className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-[#FF1744] shadow-[0_0_8px_#FF1744]"
            style={{ left: 16 + currentTime * pxPerSec }}
          >
            <div className="w-3 h-3 -ml-[5px] rounded-b-sm bg-[#FF1744]" />
          </div>

          {/* Track 1: Main Video / Photo Filmstrip */}
          <div className="relative h-12 mt-2">
            {mainClips.map((clip, idx) => {
              const isSel = selection?.kind === 'clip' && selection.id === clip.id;
              const widthPx = Math.max(36, clip.duration * pxPerSec);
              return (
                <React.Fragment key={clip.id}>
                  <div
                    onClick={() => setSelection({ kind: 'clip', id: clip.id })}
                    className={`absolute top-0 bottom-0 rounded-lg overflow-hidden border-2 cursor-pointer flex ${
                      isSel ? 'border-white shadow-lg' : 'border-white/20'
                    }`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: widthPx,
                    }}
                  >
                    {/* Filmstrip repeating thumbs */}
                    <div className="flex w-full h-full bg-black overflow-hidden">
                      {Array.from({
                        length: Math.max(1, Math.ceil(widthPx / 42)),
                      }).map((_, i) => (
                        <img
                          key={i}
                          src={clip.thumbnailUrl || clip.src}
                          alt={clip.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-[42px] object-cover shrink-0 opacity-90"
                        />
                      ))}
                    </div>

                    {/* Keyframe diamonds on clip */}
                    {clip.keyframes.map((kf) => (
                      <div
                        key={kf.id}
                        className="absolute bottom-1 w-2 h-2 rotate-45 bg-[#F5B82E] border border-black"
                        style={{
                          left: Math.min(widthPx - 10, Math.max(4, kf.time * pxPerSec)),
                        }}
                      />
                    ))}

                    {/* Right Trim Handle */}
                    <div
                      onPointerDown={(e) =>
                        dragTimelineItem(
                          e,
                          'trimRight',
                          'clip',
                          clip.id,
                          clip.startTime,
                          clip.duration
                        )
                      }
                      className="absolute right-0 top-0 bottom-0 w-3 bg-white/85 hover:bg-[#FF1744] cursor-ew-resize flex items-center justify-center"
                    >
                      <div className="w-0.5 h-4 bg-black/60 rounded" />
                    </div>
                  </div>

                  {/* Transition Connector Badge between clips */}
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelection({ kind: 'clip', id: clip.id });
                        setActiveSheet('transitions');
                      }}
                      title="Edit Transition"
                      style={{ left: clip.startTime * pxPerSec - 11 }}
                      className={`absolute top-3 z-20 w-5.5 h-6 rounded-md border text-[10px] font-bold flex items-center justify-center cursor-pointer ${
                        clip.transitionIn.type !== 'none'
                          ? 'bg-[#FF1744] border-white text-white'
                          : 'bg-[#1A1A26] border-white/30 text-slate-200 hover:border-white'
                      }`}
                    >
                      ||
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Track 2: Overlay / PIP Clips (if any) */}
          {overlayClips.length > 0 && (
            <div className="relative h-8 mt-1.5">
              {overlayClips.map((clip) => {
                const isSel = selection?.kind === 'clip' && selection.id === clip.id;
                return (
                  <div
                    key={clip.id}
                    onClick={() => setSelection({ kind: 'clip', id: clip.id })}
                    onPointerDown={(e) =>
                      dragTimelineItem(
                        e,
                        'move',
                        'clip',
                        clip.id,
                        clip.startTime,
                        clip.duration
                      )
                    }
                    className={`absolute top-0 bottom-0 rounded-lg px-2 flex items-center text-[10px] font-semibold truncate border cursor-grab ${
                      isSel
                        ? 'bg-amber-600/80 border-white text-white'
                        : 'bg-amber-700/50 border-amber-400/40 text-amber-100'
                    }`}
                    style={{
                      left: clip.startTime * pxPerSec,
                      width: Math.max(48, clip.duration * pxPerSec),
                    }}
                  >
                    PIP · {clip.name}
                  </div>
                );
              })}
            </div>
          )}

          {/* Track 3: Text & Sticker Layers (Purple/Magenta bar like screenshot) */}
          {(project.textLayers.length > 0 || project.stickerLayers.length > 0) && (
            <div className="relative h-8 mt-1.5">
              {project.textLayers.map((txt) => {
                const isSel = selection?.kind === 'text' && selection.id === txt.id;
                return (
                  <div
                    key={txt.id}
                    onClick={() => setSelection({ kind: 'text', id: txt.id })}
                    onPointerDown={(e) =>
                      dragTimelineItem(
                        e,
                        'move',
                        'text',
                        txt.id,
                        txt.startTime,
                        txt.duration
                      )
                    }
                    className={`absolute top-0 bottom-0 rounded-lg px-2.5 flex items-center gap-1.5 text-[11px] font-medium truncate border cursor-grab ${
                      isSel
                        ? 'bg-[#A82476] border-white text-white'
                        : 'bg-[#7A1B58] border-[#E040FB]/40 text-white/95'
                    }`}
                    style={{
                      left: txt.startTime * pxPerSec,
                      width: Math.max(64, txt.duration * pxPerSec),
                    }}
                  >
                    <span className="font-bold">T</span>
                    <span className="truncate">{txt.text}</span>
                  </div>
                );
              })}
              {project.stickerLayers.map((stk) => {
                const isSel = selection?.kind === 'sticker' && selection.id === stk.id;
                return (
                  <div
                    key={stk.id}
                    onClick={() => setSelection({ kind: 'sticker', id: stk.id })}
                    onPointerDown={(e) =>
                      dragTimelineItem(
                        e,
                        'move',
                        'sticker',
                        stk.id,
                        stk.startTime,
                        stk.duration
                      )
                    }
                    className={`absolute top-0 bottom-0 rounded-lg px-2 flex items-center gap-1 text-[11px] font-medium truncate border cursor-grab ${
                      isSel
                        ? 'bg-pink-600 border-white text-white'
                        : 'bg-pink-800/70 border-pink-400/40 text-white'
                    }`}
                    style={{
                      left: stk.startTime * pxPerSec,
                      width: Math.max(54, stk.duration * pxPerSec),
                    }}
                  >
                    <span>{stk.kind === 'emoji' ? stk.value : '★'}</span>
                    <span className="truncate">{stk.kind === 'shape' ? stk.shapeType : 'Sticker'}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Track 4: Effect Layers (Blue/Indigo bar like screenshot) */}
          {project.effectLayers.length > 0 && (
            <div className="relative h-8 mt-1.5">
              {project.effectLayers.map((fx) => {
                const isSel = selection?.kind === 'effect' && selection.id === fx.id;
                return (
                  <div
                    key={fx.id}
                    onClick={() => setSelection({ kind: 'effect', id: fx.id })}
                    onPointerDown={(e) =>
                      dragTimelineItem(
                        e,
                        'move',
                        'effect',
                        fx.id,
                        fx.startTime,
                        fx.duration
                      )
                    }
                    className={`absolute top-0 bottom-0 rounded-lg px-2.5 flex items-center gap-1.5 text-[11px] font-medium truncate border cursor-grab ${
                      isSel
                        ? 'bg-[#4D44C6] border-white text-white'
                        : 'bg-[#3B339E] border-indigo-400/40 text-indigo-50'
                    }`}
                    style={{
                      left: fx.startTime * pxPerSec,
                      width: Math.max(68, fx.duration * pxPerSec),
                    }}
                  >
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span className="truncate">{fx.name}</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Track 5: Audio Waveform Track (Emerald bar like screenshot) */}
          {project.audioClips.length > 0 && (
            <div className="relative h-9 mt-1.5">
              {project.audioClips.map((aud) => {
                const isSel = selection?.kind === 'audio' && selection.id === aud.id;
                const wPx = Math.max(80, aud.duration * pxPerSec);
                return (
                  <div
                    key={aud.id}
                    onClick={() => setSelection({ kind: 'audio', id: aud.id })}
                    onPointerDown={(e) =>
                      dragTimelineItem(
                        e,
                        'move',
                        'audio',
                        aud.id,
                        aud.startTime,
                        aud.duration
                      )
                    }
                    className={`absolute top-0 bottom-0 rounded-lg px-2 flex items-center gap-2 overflow-hidden border cursor-grab ${
                      isSel
                        ? 'bg-emerald-700/80 border-white text-white'
                        : 'bg-emerald-900/75 border-emerald-400/40 text-emerald-100'
                    }`}
                    style={{
                      left: aud.startTime * pxPerSec,
                      width: wPx,
                    }}
                  >
                    <Music className="w-3 h-3 shrink-0 text-emerald-300" />
                    <span className="text-[10px] font-medium truncate max-w-[75px] shrink-0">
                      {aud.name}
                    </span>
                    {/* Real Decoded Waveform Bars */}
                    <div className="flex-1 h-5 flex items-center gap-[1.5px] overflow-hidden opacity-85">
                      {aud.waveform.map((amp, i) => (
                        <div
                          key={i}
                          className="w-[2px] rounded-full bg-emerald-300 shrink-0"
                          style={{ height: `${Math.max(18, Math.round(amp * 100))}%` }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Contextual Action Strip (when an item is selected & sheet is closed) */}
      {selection && activeSheet === 'none' && (
        <div className="px-2 py-1.5 bg-[#101018] border-t border-white/8 flex items-center gap-1 overflow-x-auto shrink-0">
          {selectedClip && (
            <>
              <button
                type="button"
                onClick={handleSplitAtPlayhead}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setKeyframeInitialTab('transform');
                  setActiveSheet('keyframe');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#FF1744]/20 hover:bg-[#FF1744]/30 border border-[#FF1744]/40 text-[11px] font-medium text-[#FF6B88] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Diamond className="w-3.5 h-3.5" />
                <span>Keyframe</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setKeyframeInitialTab('curve');
                  setActiveSheet('keyframe');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Curve</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setKeyframeInitialTab('speed');
                  setActiveSheet('keyframe');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Speed</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setKeyframeInitialTab('mask');
                  setActiveSheet('keyframe');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Mask/Chroma</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSheet('filters')}
                className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Filter</span>
              </button>
            </>
          )}

          {(selectedText || selectedSticker) && (
            <>
              <button
                type="button"
                onClick={() => {
                  setKeyframeInitialTab('transform');
                  setActiveSheet('keyframe');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-[#FF1744]/20 border border-[#FF1744]/40 text-[11px] font-medium text-[#FF6B88] flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Diamond className="w-3.5 h-3.5" />
                <span>Keyframe & Curve</span>
              </button>
              {selectedText && (
                <button
                  type="button"
                  onClick={() => setActiveSheet('text')}
                  className="px-2.5 py-1.5 rounded-lg bg-white/8 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>Edit Text</span>
                </button>
              )}
            </>
          )}

          {selectedEffect && (
            <button
              type="button"
              onClick={() => setActiveSheet('effects')}
              className="px-2.5 py-1.5 rounded-lg bg-white/8 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Adjust Effect</span>
            </button>
          )}

          {selectedAudio && (
            <button
              type="button"
              onClick={() => setActiveSheet('audio')}
              className="px-2.5 py-1.5 rounded-lg bg-white/8 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              <span>Audio Mix</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDuplicateSelected}
            className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-medium text-white flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            onClick={handleDeleteSelected}
            className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-medium text-rose-400 flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      )}

      {/* Active Sub-Sheet Drawer OR Root Bottom Toolbar */}
      {activeSheet === 'effects' && (
        <EffectsSheet
          currentTime={currentTime}
          existingEffect={selectedEffect}
          onApply={(fx) => {
            const exists = project.effectLayers.some((e) => e.id === fx.id);
            const nextEffects = exists
              ? project.effectLayers.map((e) => (e.id === fx.id ? fx : e))
              : [...project.effectLayers, fx];
            onChangeProject({ ...project, effectLayers: nextEffects }, true);
            setSelection({ kind: 'effect', id: fx.id });
          }}
          onReset={() => {
            if (selectedEffect) {
              onChangeProject(
                {
                  ...project,
                  effectLayers: project.effectLayers.filter(
                    (e) => e.id !== selectedEffect.id
                  ),
                },
                true
              );
            }
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'transitions' && activeMainClipAtPlayhead && (
        <TransitionsSheet
          currentTransition={activeMainClipAtPlayhead.transitionIn}
          onApply={(tr) => {
            onChangeProject(
              {
                ...project,
                clips: project.clips.map((c) =>
                  c.id === activeMainClipAtPlayhead.id
                    ? { ...c, transitionIn: tr }
                    : c
                ),
              },
              true
            );
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'text' && (
        <TextSheet
          currentTime={currentTime}
          existingText={selectedText}
          onApply={(layer) => {
            const exists = project.textLayers.some((t) => t.id === layer.id);
            const nextTexts = exists
              ? project.textLayers.map((t) => (t.id === layer.id ? layer : t))
              : [...project.textLayers, layer];
            onChangeProject({ ...project, textLayers: nextTexts }, true);
            setSelection({ kind: 'text', id: layer.id });
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'stickers' && (
        <StickersSheet
          currentTime={currentTime}
          onAddSticker={(stk) => {
            onChangeProject(
              { ...project, stickerLayers: [...project.stickerLayers, stk] },
              true
            );
            setSelection({ kind: 'sticker', id: stk.id });
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'filters' && activeMainClipAtPlayhead && (
        <FiltersSheet
          currentFilter={activeMainClipAtPlayhead.filter || DEFAULT_FILTER}
          onChangeLive={(filter) => {
            onChangeProject(
              {
                ...project,
                clips: project.clips.map((c) =>
                  c.id === activeMainClipAtPlayhead.id ? { ...c, filter } : c
                ),
              },
              false
            );
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'audio' && (
        <AudioSheet
          currentTime={currentTime}
          audioAssets={audioAssets}
          selectedAudio={selectedAudio}
          onAddAudioClip={(clip) => {
            onChangeProject(
              { ...project, audioClips: [...project.audioClips, clip] },
              true
            );
            setSelection({ kind: 'audio', id: clip.id });
          }}
          onUpdateSelectedAudio={(updated) => {
            onChangeProject(
              {
                ...project,
                audioClips: project.audioClips.map((a) =>
                  a.id === updated.id ? updated : a
                ),
              },
              false
            );
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'keyframe' &&
        (selectedClip || selectedText || selectedSticker || activeMainClipAtPlayhead) && (() => {
          const target =
            selectedText || selectedSticker || selectedClip || activeMainClipAtPlayhead!;
          const isClipTarget = 'filter' in target;
          return (
            <KeyframeCurveSheet
              initialTab={keyframeInitialTab}
              localTime={Math.max(0, currentTime - target.startTime)}
              duration={target.duration}
              transform={target.transform}
              keyframes={target.keyframes}
              blendMode={target.blendMode}
              isClip={isClipTarget}
              speed={isClipTarget ? (target as VideoClip).speed : 1}
              velocityCurve={
                isClipTarget ? (target as VideoClip).velocityCurve : 'normal'
              }
              reverse={isClipTarget ? (target as VideoClip).reverse : false}
              motionBlur={isClipTarget ? (target as VideoClip).motionBlur : 0}
              mask={isClipTarget ? (target as VideoClip).mask : undefined}
              chromaKey={isClipTarget ? (target as VideoClip).chromaKey : undefined}
              onUpdateTransform={(t) => {
                if (selectedText && target.id === selectedText.id) {
                  onChangeProject(
                    {
                      ...project,
                      textLayers: project.textLayers.map((x) =>
                        x.id === target.id ? { ...x, transform: t } : x
                      ),
                    },
                    false
                  );
                } else if (selectedSticker && target.id === selectedSticker.id) {
                  onChangeProject(
                    {
                      ...project,
                      stickerLayers: project.stickerLayers.map((x) =>
                        x.id === target.id ? { ...x, transform: t } : x
                      ),
                    },
                    false
                  );
                } else {
                  onChangeProject(
                    {
                      ...project,
                      clips: project.clips.map((x) =>
                        x.id === target.id ? { ...x, transform: t } : x
                      ),
                    },
                    false
                  );
                }
              }}
              onUpdateKeyframes={(kfs) => {
                if (selectedText && target.id === selectedText.id) {
                  onChangeProject(
                    {
                      ...project,
                      textLayers: project.textLayers.map((x) =>
                        x.id === target.id ? { ...x, keyframes: kfs } : x
                      ),
                    },
                    true
                  );
                } else if (selectedSticker && target.id === selectedSticker.id) {
                  onChangeProject(
                    {
                      ...project,
                      stickerLayers: project.stickerLayers.map((x) =>
                        x.id === target.id ? { ...x, keyframes: kfs } : x
                      ),
                    },
                    true
                  );
                } else {
                  onChangeProject(
                    {
                      ...project,
                      clips: project.clips.map((x) =>
                        x.id === target.id ? { ...x, keyframes: kfs } : x
                      ),
                    },
                    true
                  );
                }
              }}
              onUpdateBlendMode={(bm) => {
                if (selectedText && target.id === selectedText.id) {
                  onChangeProject(
                    {
                      ...project,
                      textLayers: project.textLayers.map((x) =>
                        x.id === target.id ? { ...x, blendMode: bm } : x
                      ),
                    },
                    true
                  );
                } else if (selectedSticker && target.id === selectedSticker.id) {
                  onChangeProject(
                    {
                      ...project,
                      stickerLayers: project.stickerLayers.map((x) =>
                        x.id === target.id ? { ...x, blendMode: bm } : x
                      ),
                    },
                    true
                  );
                } else {
                  onChangeProject(
                    {
                      ...project,
                      clips: project.clips.map((x) =>
                        x.id === target.id ? { ...x, blendMode: bm } : x
                      ),
                    },
                    true
                  );
                }
              }}
              onUpdateClipExtras={(patch) => {
                if (!isClipTarget) return;
                onChangeProject(
                  {
                    ...project,
                    clips: project.clips.map((x) =>
                      x.id === target.id ? { ...x, ...patch } : x
                    ),
                  },
                  true
                );
              }}
              onClose={() => setActiveSheet('none')}
            />
          );
        })()}

      {/* Root Bottom Editor Toolbar (matching screenshot: Edit, Audio, Text, Effect, Sticker + Filter + Overlay) */}
      {activeSheet === 'none' && (
        <div className="shrink-0 bg-[#0B0B11] border-t border-white/10 px-1.5 py-1.5 flex items-center justify-between overflow-x-auto gap-0.5">
          {[
            {
              id: 'edit',
              label: 'Edit',
              icon: <Scissors className="w-5 h-5" />,
              onClick: () => {
                if (!selection && project.clips[0]) {
                  setSelection({ kind: 'clip', id: project.clips[0].id });
                }
                setKeyframeInitialTab('transform');
                setActiveSheet('keyframe');
              },
            },
            {
              id: 'audio',
              label: 'Audio',
              icon: <Music className="w-5 h-5" />,
              onClick: () => setActiveSheet('audio'),
            },
            {
              id: 'text',
              label: 'Text',
              icon: <Type className="w-5 h-5" />,
              onClick: () => {
                if (selection?.kind !== 'text') setSelection(null);
                setActiveSheet('text');
              },
            },
            {
              id: 'effect',
              label: 'Effect',
              icon: <Sparkles className="w-5 h-5" />,
              onClick: () => {
                if (selection?.kind !== 'effect') setSelection(null);
                setActiveSheet('effects');
              },
            },
            {
              id: 'sticker',
              label: 'Sticker',
              icon: <Sticker className="w-5 h-5" />,
              onClick: () => setActiveSheet('stickers'),
            },
            {
              id: 'filter',
              label: 'Filter',
              icon: <Palette className="w-5 h-5" />,
              onClick: () => setActiveSheet('filters'),
            },
            {
              id: 'overlay',
              label: 'Overlay',
              icon: <Plus className="w-5 h-5" />,
              onClick: () => overlayFileRef.current?.click(),
            },
          ].map((tool) => (
            <button
              key={tool.id}
              type="button"
              onClick={tool.onClick}
              className="min-w-[52px] flex-1 min-h-[46px] flex flex-col items-center justify-center gap-1 rounded-xl text-slate-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            >
              {tool.icon}
              <span className="text-[10px] font-medium whitespace-nowrap">
                {tool.label}
              </span>
            </button>
          ))}
          <input
            ref={overlayFileRef}
            type="file"
            accept="video/*,image/*"
            onChange={handleAddOverlayFile}
            className="hidden"
          />
        </div>
      )}
    </div>
  );
};
