import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftToLine,
  ArrowRightToLine,
  Copy,
  Droplet,
  Eye,
  EyeOff,
  Gauge,
  Gem,
  Layers,
  Lock,
  Maximize2,
  Minimize2,
  MoreVertical,
  Move,
  PaintBucket,
  Pause,
  Pencil,
  Play,
  PlusSquare,
  Redo2,
  Scissors,
  Shapes,
  SkipBack,
  SkipForward,
  Sparkles,
  SquareDashedBottom,
  Star,
  Trash2,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ActiveSheet,
  AudioClip,
  BlendMode,
  DrawingLayer,
  EffectLayer,
  ExportResolution,
  MediaAsset,
  SelectionTarget,
  ShapeType,
  StickerLayer,
  TextLayer,
  VideoClip,
  VideoProject,
} from '../types/editor';
import { WebGLCompositor } from '../engine/webglCompositor';
import { extractWaveformFromSrc, formatPreciseTime } from '../utils/audioSynth';
import {
  createAudioClipFromAsset,
  createClipFromAsset,
  DEFAULT_FILTER,
  getDimensionsForProject,
  getProjectDuration,
  uid,
} from '../utils/sampleMedia';
import { EffectsBrowserModal } from './EffectsBrowserModal';
import { TransitionsSheet } from './sheets/TransitionsSheet';
import { TextSheet } from './sheets/TextSheet';
import { StickersSheet } from './sheets/StickersSheet';
import { FiltersSheet } from './sheets/FiltersSheet';
import { AudioSheet } from './sheets/AudioSheet';
import { KeyframeCurveSheet } from './sheets/KeyframeCurveSheet';
import { AddLayerSheet } from './sheets/AddLayerSheet';
import {
  BorderShadowSheet,
  ColorFillSheet,
  DrawSheet,
} from './sheets/ColorBorderDrawSheets';

interface EditorWorkspaceProps {
  project: VideoProject;
  mediaAssets: MediaAsset[];
  onChangeProject: (next: VideoProject, recordHistory?: boolean) => void;
  onAddUserAssets: (assets: MediaAsset[]) => void;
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
  onAddUserAssets,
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
  const audioPoolRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [pxPerSec, setPxPerSec] = useState(46);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>('none');
  const [keyframeInitialTab, setKeyframeInitialTab] = useState<
    'transform' | 'curve' | 'speed' | 'mask'
  >('transform');
  const [selection, setSelection] = useState<SelectionTarget>(
    project.stickerLayers[0]
      ? { kind: 'sticker', id: project.stickerLayers[0].id }
      : project.clips[0]
      ? { kind: 'clip', id: project.clips[0].id }
      : null
  );
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [scrubbingPlayhead, setScrubbingPlayhead] = useState(false);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [previewMode, setPreviewMode] = useState<'Auto' | 'HD' | 'Fast'>('Auto');
  const [menuOpen, setMenuOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState(project.title);

  const totalDuration = useMemo(() => getProjectDuration(project), [project]);

  const previewDims = useMemo(() => {
    const scale = previewMode === 'Fast' ? 0.45 : previewMode === 'HD' ? 0.85 : 0.65;
    return getDimensionsForProject(
      project.aspectRatio,
      '720P',
      scale,
      project.customWidth,
      project.customHeight
    );
  }, [project.aspectRatio, project.customWidth, project.customHeight, previewMode]);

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

  useEffect(() => {
    const comp = compositorRef.current;
    if (!comp) return;
    comp.syncVideosLive(project, currentTime, isPlaying);
    comp.renderFrame(project, currentTime, previewDims.width, previewDims.height);
  }, [project, currentTime, isPlaying, previewDims]);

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

  // Sync Audio Clips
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
        if (clip.fadeOut > 0 && clip.startTime + clip.duration - currentTime < clip.fadeOut) {
          vol *= (clip.startTime + clip.duration - currentTime) / clip.fadeOut;
        }
        el.volume = Math.min(1, Math.max(0, vol));
        if (Math.abs(el.currentTime - localT) > 0.35) {
          el.currentTime = Math.max(0, localT);
        }
        if (el.paused) el.play().catch(() => {});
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
  const selectedDrawing =
    selection?.kind === 'drawing'
      ? (project.drawingLayers || []).find((d) => d.id === selection.id) || null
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

  const activeTitle = useMemo(() => {
    if (selectedSticker) {
      return selectedSticker.shapeType
        ? selectedSticker.shapeType.charAt(0).toUpperCase() +
            selectedSticker.shapeType.slice(1)
        : 'Sticker';
    }
    if (selectedText) return selectedText.text.slice(0, 18) || 'Text';
    if (selectedClip) return selectedClip.name;
    if (selectedEffect) return selectedEffect.name;
    if (selectedAudio) return selectedAudio.name;
    if (selectedDrawing) return selectedDrawing.name;
    return project.title;
  }, [
    selectedSticker,
    selectedText,
    selectedClip,
    selectedEffect,
    selectedAudio,
    selectedDrawing,
    project.title,
  ]);

  const handleSplitAtPlayhead = useCallback(() => {
    const target = selectedClip || activeMainClipAtPlayhead;
    if (!target) return;
    if (
      currentTime <= target.startTime + 0.2 ||
      currentTime >= target.startTime + target.duration - 0.2
    ) {
      return;
    }

    const leftDur = Number((currentTime - target.startTime).toFixed(2));
    const rightDur = Number((target.duration - leftDur).toFixed(2));
    const leftClip: VideoClip = { ...target, duration: leftDur };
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

  const handleTrimEdge = (side: 'left' | 'right') => {
    if (!selectedClip) return;
    if (side === 'left' && currentTime > selectedClip.startTime && currentTime < selectedClip.startTime + selectedClip.duration - 0.2) {
      const cut = currentTime - selectedClip.startTime;
      onChangeProject(
        {
          ...project,
          clips: project.clips.map((c) =>
            c.id === selectedClip.id
              ? {
                  ...c,
                  startTime: currentTime,
                  duration: Number((c.duration - cut).toFixed(2)),
                  trimStart: c.trimStart + cut * c.speed,
                }
              : c
          ),
        },
        true
      );
    } else if (side === 'right' && currentTime > selectedClip.startTime + 0.2 && currentTime < selectedClip.startTime + selectedClip.duration) {
      const nextDur = Number((currentTime - selectedClip.startTime).toFixed(2));
      onChangeProject(
        {
          ...project,
          clips: project.clips.map((c) =>
            c.id === selectedClip.id ? { ...c, duration: nextDur } : c
          ),
        },
        true
      );
    }
  };

  const handleDeleteSelected = useCallback(() => {
    if (!selection) return;
    if (selection.kind === 'clip') {
      if (project.clips.length <= 1) return;
      const remaining = project.clips.filter((c) => c.id !== selection.id);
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
        { ...project, textLayers: project.textLayers.filter((t) => t.id !== selection.id) },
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
    } else if (selection.kind === 'drawing') {
      onChangeProject(
        {
          ...project,
          drawingLayers: (project.drawingLayers || []).filter(
            (d) => d.id !== selection.id
          ),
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
    } else if (selection.kind === 'sticker' && selectedSticker) {
      const clone: StickerLayer = {
        ...selectedSticker,
        id: uid('stk'),
        transform: {
          ...selectedSticker.transform,
          x: Math.min(0.8, selectedSticker.transform.x + 0.1),
          y: Math.min(0.8, selectedSticker.transform.y + 0.1),
        },
      };
      onChangeProject(
        { ...project, stickerLayers: [...project.stickerLayers, clone] },
        true
      );
      setSelection({ kind: 'sticker', id: clone.id });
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

  // Keyboard shortcuts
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

  // Interactive Transform Bounding Box handlers
  const boxDragRef = useRef<{
    mode: 'move' | 'scale' | 'rotate' | null;
    startX: number;
    startY: number;
    initTx: number;
    initTy: number;
    initScale: number;
    initRot: number;
  }>({
    mode: null,
    startX: 0,
    startY: 0,
    initTx: 0,
    initTy: 0,
    initScale: 1,
    initRot: 0,
  });

  const activeTransformTarget =
    selectedText || selectedSticker || selectedDrawing || selectedClip;

  const updateTargetTransform = (patch: Partial<{ x: number; y: number; scale: number; rotation: number; opacity: number }>) => {
    if (!activeTransformTarget) return;
    if (selectedText) {
      onChangeProject(
        {
          ...project,
          textLayers: project.textLayers.map((t) =>
            t.id === selectedText.id
              ? { ...t, transform: { ...t.transform, ...patch } }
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
              ? { ...s, transform: { ...s.transform, ...patch } }
              : s
          ),
        },
        false
      );
    } else if (selectedDrawing) {
      onChangeProject(
        {
          ...project,
          drawingLayers: (project.drawingLayers || []).map((d) =>
            d.id === selectedDrawing.id
              ? { ...d, transform: { ...d.transform, ...patch } }
              : d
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
              ? { ...c, transform: { ...c.transform, ...patch } }
              : c
          ),
        },
        false
      );
    }
  };

  const startBoxTransform = (
    e: React.PointerEvent,
    mode: 'move' | 'scale' | 'rotate'
  ) => {
    e.stopPropagation();
    if (!activeTransformTarget) return;
    const t = activeTransformTarget.transform;
    boxDragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      initTx: t.x,
      initTy: t.y,
      initScale: t.scale,
      initRot: t.rotation,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const moveBoxTransform = (e: React.PointerEvent) => {
    if (!boxDragRef.current.mode || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dx = e.clientX - boxDragRef.current.startX;
    const dy = e.clientY - boxDragRef.current.startY;

    if (boxDragRef.current.mode === 'move') {
      const nx = Math.min(1, Math.max(-1, Number((boxDragRef.current.initTx + dx / (rect.width / 2)).toFixed(3))));
      const ny = Math.min(1, Math.max(-1, Number((boxDragRef.current.initTy + dy / (rect.height / 2)).toFixed(3))));
      updateTargetTransform({ x: nx, y: ny });
    } else if (boxDragRef.current.mode === 'scale') {
      const delta = (dx + dy) / 140;
      const ns = Math.min(3, Math.max(0.2, Number((boxDragRef.current.initScale + delta).toFixed(2))));
      updateTargetTransform({ scale: ns });
    } else if (boxDragRef.current.mode === 'rotate') {
      const nr = Math.round(boxDragRef.current.initRot + dx * 0.8);
      updateTargetTransform({ rotation: nr });
    }
  };

  const endBoxTransform = () => {
    boxDragRef.current.mode = null;
  };

  // Timeline scrubbing on ruler
  const updateTimeFromPointer = (clientX: number) => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const leftOffset = controlsCollapsed ? 12 : 96;
    const x = clientX - rect.left + el.scrollLeft - leftOffset;
    const t = Math.min(totalDuration, Math.max(0, x / pxPerSec));
    setCurrentTime(Number(t.toFixed(2)));
  };

  const handleAddMediaFromDrawer = (asset: MediaAsset) => {
    if (asset.type === 'audio') {
      const ac = createAudioClipFromAsset(asset, currentTime);
      onChangeProject({ ...project, audioClips: [...project.audioClips, ac] }, true);
      setSelection({ kind: 'audio', id: ac.id });
    } else {
      const isMainEmpty = project.clips.length === 0;
      const newClip = createClipFromAsset(
        asset,
        isMainEmpty ? 0 : currentTime,
        isMainEmpty ? 'main' : 'overlay'
      );
      if (!isMainEmpty) newClip.transform.scale = 0.65;
      onChangeProject({ ...project, clips: [...project.clips, newClip] }, true);
      setSelection({ kind: 'clip', id: newClip.id });
    }
  };

  const handleUploadFromDrawer = async (file: File) => {
    const url = URL.createObjectURL(file);
    const id = uid('up');
    if (file.type.startsWith('audio/')) {
      const info = await extractWaveformFromSrc(url, 64);
      const asset: MediaAsset = {
        id,
        name: file.name,
        type: 'audio',
        src: url,
        thumbnailUrl: '',
        duration: info.duration,
        waveform: info.waveform,
      };
      onAddUserAssets([asset]);
      handleAddMediaFromDrawer(asset);
    } else {
      const isVid = file.type.startsWith('video/');
      const asset: MediaAsset = {
        id,
        name: file.name,
        type: isVid ? 'video' : 'image',
        src: url,
        thumbnailUrl: isVid ? '' : url,
        duration: 5,
      };
      onAddUserAssets([asset]);
      handleAddMediaFromDrawer(asset);
    }
    setActiveSheet('none');
  };

  const handleAddShape = (shape: ShapeType) => {
    const stk: StickerLayer = {
      id: uid('stk'),
      kind: 'shape',
      value: shape,
      shapeType: shape,
      color: '#F5C938',
      strokeColor: '#FFFFFF',
      borderWidth: 0,
      shadowColor: '#000000',
      shadowBlur: 0,
      animated: false,
      animationStyle: 'pulse',
      startTime: currentTime,
      duration: 4,
      transform: { x: 0, y: 0, scale: 0.9, rotation: 0, opacity: 1 },
      keyframes: [],
      blendMode: 'normal',
      visible: true,
    };
    onChangeProject(
      { ...project, stickerLayers: [...project.stickerLayers, stk] },
      true
    );
    setSelection({ kind: 'sticker', id: stk.id });
  };

  const mainClips = project.clips
    .filter((c) => c.track === 'main')
    .sort((a, b) => a.startTime - b.startTime);
  const overlayClips = project.clips.filter((c) => c.track === 'overlay');
  const timelineWidth = Math.max(320, Math.ceil((totalDuration + 2) * pxPerSec));
  const audioAssets = mediaAssets.filter((m) => m.type === 'audio');

  const renderLayerStripRow = (
    id: string,
    kind: NonNullable<SelectionTarget>['kind'],
    label: string,
    startTime: number,
    duration: number,
    visible: boolean,
    barColorClass: string,
    locked = false,
    onToggleVisible?: () => void,
    onToggleLock?: () => void,
    extraContent?: React.ReactNode
  ) => {
    const isSel = selection?.kind === kind && selection.id === id;
    const wPx = Math.max(54, duration * pxPerSec);
    return (
      <div key={id} className="flex items-center h-11 relative">
        {/* Left Track Controls (Eye, Lock, Dot) matching Screenshot 1 */}
        {!controlsCollapsed && (
          <div className="w-[88px] shrink-0 h-full pr-1.5 flex items-center gap-1 sticky left-0 z-20 bg-[#0D0F18]">
            <div
              className={`flex-1 h-9 rounded-lg px-1.5 flex items-center justify-between ${
                isSel ? 'bg-[#175B38]' : 'bg-[#171A26]'
              }`}
            >
              <button
                type="button"
                onClick={onToggleVisible}
                className="w-6 h-6 flex items-center justify-center text-[#00E676] cursor-pointer"
                aria-label="Toggle visibility"
              >
                {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
              </button>
              <button
                type="button"
                onClick={onToggleLock}
                className="w-5 h-5 flex items-center justify-center text-slate-400 cursor-pointer"
                aria-label="Toggle lock"
              >
                {locked ? <Lock className="w-3 h-3 text-amber-400" /> : <Unlock className="w-3 h-3 opacity-50" />}
              </button>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isSel ? 'bg-white' : 'bg-slate-500'
                }`}
              />
            </div>
          </div>
        )}

        {/* Timeline Bar */}
        <div className="relative flex-1 h-9">
          <div
            onClick={() => setSelection({ kind, id })}
            className={`absolute top-0 bottom-0 rounded-lg px-2.5 flex items-center gap-1.5 text-xs font-medium truncate cursor-pointer border-2 transition-colors ${barColorClass} ${
              isSel ? 'border-[#00E676] shadow-[0_0_12px_rgba(0,230,118,0.25)]' : 'border-white/15'
            } ${!visible ? 'opacity-45' : ''}`}
            style={{ left: startTime * pxPerSec, width: wPx }}
          >
            {extraContent || <span className="truncate">{label}</span>}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#11131F] relative select-none">
      {/* Top Bar matching Screenshot 1 */}
      <header className="px-2.5 py-2 flex items-center justify-between bg-[#181A28] border-b border-white/8 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Home"
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 text-white cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {renaming ? (
            <input
              type="text"
              autoFocus
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              onBlur={() => {
                if (renameText.trim()) {
                  onChangeProject({ ...project, title: renameText.trim() }, true);
                }
                setRenaming(false);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (renameText.trim()) {
                    onChangeProject({ ...project, title: renameText.trim() }, true);
                  }
                  setRenaming(false);
                }
              }}
              className="w-32 bg-[#0F111A] border border-[#00E676] rounded-lg px-2 py-1 text-sm text-white outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setRenameText(project.title);
                setRenaming(true);
              }}
              className="flex items-center gap-1.5 min-w-0 px-1 py-1 rounded-lg hover:bg-white/5 cursor-pointer"
            >
              <span className="text-sm font-semibold text-white truncate max-w-[130px]">
                {activeTitle}
              </span>
              <Pencil className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!selection}
            onClick={handleDuplicateSelected}
            aria-label="Duplicate layer"
            className="w-9 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 disabled:opacity-30 text-slate-200 cursor-pointer"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={!selection}
            onClick={handleDeleteSelected}
            aria-label="Delete layer"
            className="w-9 h-10 flex items-center justify-center rounded-xl hover:bg-rose-500/15 disabled:opacity-30 text-rose-500 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onOpenExport();
            }}
            aria-label="Export video"
            title="Export & Fast Render"
            className="w-9 h-10 flex items-center justify-center rounded-xl hover:bg-white/10 text-[#7C5CFF] cursor-pointer"
          >
            <Gem className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="More options"
            className="w-9 h-10 flex items-center justify-center rounded-full bg-[#1C2A38] hover:bg-[#24374A] text-[#00E676] cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>

        {menuOpen && (
          <div className="absolute right-3 top-14 z-50 w-44 rounded-2xl bg-[#1C1F30] border border-white/15 shadow-2xl p-1.5 space-y-1 text-xs">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setIsPlaying(false);
                onOpenExport();
              }}
              className="w-full px-3 py-2.5 rounded-xl bg-[#00E676]/15 text-[#00E676] font-semibold text-left cursor-pointer"
            >
              Fast Render / Export
            </button>
            <div className="px-3 py-1.5 flex items-center justify-between text-slate-300">
              <span>Resolution</span>
              <select
                value={project.resolution}
                onChange={(e) =>
                  onChangeProject(
                    { ...project, resolution: e.target.value as ExportResolution },
                    true
                  )
                }
                className="bg-[#121420] rounded px-1.5 py-0.5 text-white outline-none"
              >
                <option value="720P">720P</option>
                <option value="1080P">1080P</option>
                <option value="2K">2K</option>
                <option value="4K">4K</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                setPxPerSec((p) => (p > 55 ? 40 : 66));
                setMenuOpen(false);
              }}
              className="w-full px-3 py-2 rounded-xl hover:bg-white/10 text-left text-slate-200 cursor-pointer"
            >
              Toggle Timeline Zoom
            </button>
          </div>
        )}
      </header>

      {/* Canvas Preview Stage matching Screenshot 1 */}
      <div
        className={`${
          fullscreenPreview
            ? 'fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-4'
            : 'relative flex-1 min-h-[195px] bg-[#141521] flex items-center justify-center p-2.5 overflow-hidden'
        }`}
        onClick={() => {
          if (menuOpen) setMenuOpen(false);
        }}
      >
        {/* Top-right Nova quality badge */}
        {!fullscreenPreview && (
          <button
            type="button"
            onClick={() =>
              setPreviewMode((m) => (m === 'Auto' ? 'HD' : m === 'HD' ? 'Fast' : 'Auto'))
            }
            className="absolute top-2.5 right-3 z-20 px-2.5 py-1 rounded-lg bg-[#202336]/90 border border-white/10 text-[11px] font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <span className="w-2 h-2 rounded-sm bg-[#00E676]" />
            <span>Nova ▾</span>
          </button>
        )}

        {/* Composition Frame */}
        <div
          className="relative flex items-center justify-center max-h-full max-w-full bg-black border border-white/15 shadow-2xl"
          style={{
            aspectRatio:
              project.aspectRatio === 'custom' && project.customWidth && project.customHeight
                ? `${project.customWidth}/${project.customHeight}`
                : project.aspectRatio.replace(':', '/'),
            height: fullscreenPreview ? '80vh' : '100%',
            maxWidth: '100%',
          }}
        >
          {/* Corner Crop Brackets */}
          <span className="pointer-events-none absolute -top-0.5 -left-0.5 w-2.5 h-2.5 border-t-2 border-l-2 border-white/75" />
          <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2.5 h-2.5 border-t-2 border-r-2 border-white/75" />
          <span className="pointer-events-none absolute -bottom-0.5 -left-0.5 w-2.5 h-2.5 border-b-2 border-l-2 border-white/75" />
          <span className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border-b-2 border-r-2 border-white/75" />

          <canvas
            ref={canvasRef}
            width={previewDims.width}
            height={previewDims.height}
            onPointerDown={(e) => startBoxTransform(e, 'move')}
            onPointerMove={moveBoxTransform}
            onPointerUp={endBoxTransform}
            className="w-full h-full object-contain touch-none cursor-move"
          />

          {/* Interactive Alight Motion Transform Bounding Box */}
          {activeTransformTarget && !isPlaying && (
            <div
              onPointerDown={(e) => startBoxTransform(e, 'move')}
              onPointerMove={moveBoxTransform}
              onPointerUp={endBoxTransform}
              style={{
                left: `${50 + activeTransformTarget.transform.x * 50}%`,
                top: `${50 + activeTransformTarget.transform.y * 50}%`,
                transform: `translate(-50%, -50%) rotate(${activeTransformTarget.transform.rotation}deg) scale(${activeTransformTarget.transform.scale})`,
              }}
              className="absolute w-[42%] aspect-square border border-sky-400/90 touch-none cursor-move"
            >
              {/* 4 Corner Handles */}
              <div className="absolute -top-1.5 -left-1.5 w-2.5 h-2.5 rounded-full bg-white border border-sky-500" />
              <div className="absolute -top-1.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-white border border-sky-500" />
              <div className="absolute -bottom-1.5 -left-1.5 w-2.5 h-2.5 rounded-full bg-white border border-sky-500" />
              <div
                onPointerDown={(e) => startBoxTransform(e, 'scale')}
                onPointerMove={moveBoxTransform}
                onPointerUp={endBoxTransform}
                title="Drag to Scale"
                className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-white border-2 border-[#00E676] cursor-nwse-resize"
              />

              {/* Top Rotation Knob */}
              <div
                onPointerDown={(e) => startBoxTransform(e, 'rotate')}
                onPointerMove={moveBoxTransform}
                onPointerUp={endBoxTransform}
                title="Drag to Rotate"
                className="absolute -top-5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2 border-sky-400 cursor-grab"
              />

              {/* Center Pivot Crosshair */}
              <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border border-amber-400/90" />
            </div>
          )}
        </div>

        {/* Bottom-right Auto Badge */}
        {!fullscreenPreview && (
          <div className="absolute bottom-2.5 right-3 px-2.5 py-1 rounded-lg bg-[#202336]/90 border border-white/10 text-[11px] font-medium text-slate-300">
            {previewMode}
          </div>
        )}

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

      {/* Transport Bar matching Screenshot 1 (Undo, Redo, |<, Play, >|, [+], Fit) */}
      <div className="px-3 py-1.5 bg-[#181A28] border-t border-white/8 grid grid-cols-7 items-center shrink-0">
        <button
          type="button"
          disabled={!canUndo}
          onClick={onUndo}
          aria-label="Undo"
          className="h-9 flex items-center justify-center rounded-lg text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          disabled={!canRedo}
          onClick={onRedo}
          aria-label="Redo"
          className="h-9 flex items-center justify-center rounded-lg text-slate-300 hover:text-white disabled:opacity-30 cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setCurrentTime(0)}
          aria-label="Jump to Start"
          className="h-9 flex items-center justify-center rounded-lg text-slate-200 hover:text-white cursor-pointer"
        >
          <SkipBack className="w-4 h-4 fill-current" />
        </button>
        <button
          type="button"
          onClick={() => setIsPlaying((p) => !p)}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="h-10 flex items-center justify-center rounded-xl text-white hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          {isPlaying ? (
            <Pause className="w-5 h-5 fill-white" />
          ) : (
            <Play className="w-5 h-5 fill-white" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setCurrentTime(totalDuration)}
          aria-label="Jump to End"
          className="h-9 flex items-center justify-center rounded-lg text-slate-200 hover:text-white cursor-pointer"
        >
          <SkipForward className="w-4 h-4 fill-current" />
        </button>
        <button
          type="button"
          onClick={() =>
            setActiveSheet(activeSheet === 'addLayer' ? 'none' : 'addLayer')
          }
          aria-label="Add Layer"
          className={`h-9 flex items-center justify-center rounded-lg cursor-pointer ${
            activeSheet === 'addLayer' ? 'text-[#00E676]' : 'text-slate-200 hover:text-white'
          }`}
        >
          <PlusSquare className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setFullscreenPreview(true)}
          aria-label="Fullscreen Preview"
          className="h-9 flex items-center justify-center rounded-lg text-slate-200 hover:text-white cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Multi-Track Timeline Header & Tracks matching Screenshot 1 */}
      <div className="bg-[#0D0F18] border-t border-white/8 flex flex-col shrink-0">
        {/* Timecode & Ruler Row */}
        <div className="h-8 flex items-center border-b border-white/8 relative">
          <button
            type="button"
            onClick={() => setControlsCollapsed(!controlsCollapsed)}
            className="w-9 h-full flex items-center justify-center text-slate-300 hover:text-white cursor-pointer shrink-0"
            aria-label="Toggle layer controls"
          >
            <ArrowLeft
              className={`w-3.5 h-3.5 transition-transform ${
                controlsCollapsed ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div className="px-2.5 py-0.5 rounded-lg bg-[#1C1F2F] text-xs font-mono font-semibold tabular-nums text-white mx-auto z-20">
            {formatPreciseTime(currentTime)}
          </div>
        </div>

        {/* Scrollable Tracks */}
        <div
          ref={timelineScrollRef}
          className="h-[144px] overflow-x-auto overflow-y-auto relative"
        >
          <div
            className="relative min-h-full pb-2"
            style={{ width: timelineWidth + (controlsCollapsed ? 24 : 112) }}
          >
            {/* Interactive Ruler Strip */}
            <div
              className="h-5 relative cursor-pointer border-b border-white/5"
              style={{ marginLeft: controlsCollapsed ? 12 : 88 }}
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
                    {sec}s
                  </span>
                  <div className="w-px h-1.5 bg-white/20" />
                </div>
              ))}
            </div>

            {/* Crimson Playhead Needle */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-[#FF2E5B]"
              style={{
                left: (controlsCollapsed ? 12 : 88) + currentTime * pxPerSec,
              }}
            >
              <div className="w-2.5 h-2.5 -ml-[4px] rounded-b-sm bg-[#FF2E5B]" />
            </div>

            {/* Sticker / Shape Layers (e.g. Circle tan-gold bar matching Screenshot 1!) */}
            {project.stickerLayers.map((stk) =>
              renderLayerStripRow(
                stk.id,
                'sticker',
                stk.kind === 'shape'
                  ? (stk.shapeType || 'Shape').replace(/^./, (c) => c.toUpperCase())
                  : `${stk.value} Sticker`,
                stk.startTime,
                stk.duration,
                stk.visible !== false,
                'bg-[#8A6D3B] text-white',
                stk.locked,
                () =>
                  onChangeProject(
                    {
                      ...project,
                      stickerLayers: project.stickerLayers.map((s) =>
                        s.id === stk.id ? { ...s, visible: s.visible === false } : s
                      ),
                    },
                    false
                  ),
                () =>
                  onChangeProject(
                    {
                      ...project,
                      stickerLayers: project.stickerLayers.map((s) =>
                        s.id === stk.id ? { ...s, locked: !s.locked } : s
                      ),
                    },
                    false
                  )
              )
            )}

            {/* Text Layers */}
            {project.textLayers.map((txt) =>
              renderLayerStripRow(
                txt.id,
                'text',
                `T · ${txt.text}`,
                txt.startTime,
                txt.duration,
                txt.visible !== false,
                'bg-[#6D286F] text-white',
                txt.locked,
                () =>
                  onChangeProject(
                    {
                      ...project,
                      textLayers: project.textLayers.map((t) =>
                        t.id === txt.id ? { ...t, visible: t.visible === false } : t
                      ),
                    },
                    false
                  )
              )
            )}

            {/* Drawing Layers */}
            {(project.drawingLayers || []).map((drw) =>
              renderLayerStripRow(
                drw.id,
                'drawing',
                drw.name,
                drw.startTime,
                drw.duration,
                drw.visible !== false,
                'bg-[#1D5E6B] text-white',
                false,
                () =>
                  onChangeProject(
                    {
                      ...project,
                      drawingLayers: (project.drawingLayers || []).map((d) =>
                        d.id === drw.id ? { ...d, visible: d.visible === false } : d
                      ),
                    },
                    false
                  )
              )
            )}

            {/* Main Video / Image Track */}
            <div className="flex items-center h-11 relative">
              {!controlsCollapsed && (
                <div className="w-[88px] shrink-0 h-full pr-1.5 flex items-center sticky left-0 z-20 bg-[#0D0F18]">
                  <div className="flex-1 h-9 rounded-lg px-2 bg-[#171A26] flex items-center justify-between">
                    <span className="text-[10px] font-medium text-slate-300">Main</span>
                    <span className="w-2 h-2 rounded-full bg-[#00E676]" />
                  </div>
                </div>
              )}

              <div className="relative flex-1 h-9">
                {mainClips.map((clip, idx) => {
                  const isSel = selection?.kind === 'clip' && selection.id === clip.id;
                  const wPx = Math.max(44, clip.duration * pxPerSec);
                  return (
                    <React.Fragment key={clip.id}>
                      <div
                        onClick={() => setSelection({ kind: 'clip', id: clip.id })}
                        className={`absolute top-0 bottom-0 rounded-lg overflow-hidden border-2 cursor-pointer flex ${
                          isSel ? 'border-[#00E676]' : 'border-white/20'
                        }`}
                        style={{ left: clip.startTime * pxPerSec, width: wPx }}
                      >
                        <div className="flex w-full h-full bg-black overflow-hidden">
                          {Array.from({ length: Math.max(1, Math.ceil(wPx / 42)) }).map(
                            (_, i) => (
                              <img
                                key={i}
                                src={clip.thumbnailUrl || clip.src}
                                alt={clip.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-[42px] object-cover shrink-0 opacity-90"
                              />
                            )
                          )}
                        </div>
                      </div>

                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelection({ kind: 'clip', id: clip.id });
                            setActiveSheet('transitions');
                          }}
                          style={{ left: clip.startTime * pxPerSec - 10 }}
                          className={`absolute top-1.5 z-20 w-5 h-6 rounded border text-[9px] font-bold flex items-center justify-center cursor-pointer ${
                            clip.transitionIn.type !== 'none'
                              ? 'bg-[#00E676] border-white text-[#051B0E]'
                              : 'bg-[#1D2032] border-white/30 text-white'
                          }`}
                        >
                          ||
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Overlay Clips */}
            {overlayClips.map((ov) =>
              renderLayerStripRow(
                ov.id,
                'clip',
                `PIP · ${ov.name}`,
                ov.startTime,
                ov.duration,
                ov.visible !== false,
                'bg-amber-700/75 text-white',
                ov.locked
              )
            )}

            {/* Effects Track */}
            {project.effectLayers.map((fx) =>
              renderLayerStripRow(
                fx.id,
                'effect',
                fx.name,
                fx.startTime,
                fx.duration,
                fx.visible !== false,
                'bg-[#473EB8] text-white',
                false,
                () =>
                  onChangeProject(
                    {
                      ...project,
                      effectLayers: project.effectLayers.map((e) =>
                        e.id === fx.id ? { ...e, visible: e.visible === false } : e
                      ),
                    },
                    false
                  ),
                undefined,
                <div className="flex items-center gap-1 truncate">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span className="truncate">{fx.name}</span>
                </div>
              )
            )}

            {/* Audio Track */}
            {project.audioClips.map((aud) =>
              renderLayerStripRow(
                aud.id,
                'audio',
                aud.name,
                aud.startTime,
                aud.duration,
                !aud.muted,
                'bg-[#11644D] text-emerald-100',
                false,
                () =>
                  onChangeProject(
                    {
                      ...project,
                      audioClips: project.audioClips.map((a) =>
                        a.id === aud.id ? { ...a, muted: !a.muted } : a
                      ),
                    },
                    false
                  ),
                undefined,
                <div className="flex items-center gap-2 w-full overflow-hidden">
                  <span className="text-[10px] truncate max-w-[70px] shrink-0">
                    {aud.name}
                  </span>
                  <div className="flex-1 h-4 flex items-center gap-[1.5px] overflow-hidden opacity-85">
                    {aud.waveform.slice(0, 32).map((amp, i) => (
                      <div
                        key={i}
                        className="w-[2px] rounded-full bg-emerald-300 shrink-0"
                        style={{ height: `${Math.max(20, Math.round(amp * 100))}%` }}
                      />
                    ))}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </div>

      {/* Bottom Inspector Grid (Screenshot 1) OR Sub-Sheets (Screenshot 2, 5, 6) */}
      {activeSheet === 'addLayer' && (
        <AddLayerSheet
          mediaAssets={mediaAssets}
          onSelectMedia={handleAddMediaFromDrawer}
          onUploadFile={handleUploadFromDrawer}
          onSelectShape={handleAddShape}
          onOpenText={() => {
            setSelection(null);
            setActiveSheet('text');
          }}
          onOpenDraw={() => setActiveSheet('draw')}
          onOpenEffects={() => setActiveSheet('effectsBrowser')}
          onAddNullCamera={() => handleAddShape('star')}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'effectsBrowser' && (
        <EffectsBrowserModal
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

      {activeSheet === 'colorFill' && (
        <ColorFillSheet
          color={
            selectedSticker?.color ||
            selectedText?.color ||
            project.backgroundColor ||
            '#F5C938'
          }
          onChangeColor={(col) => {
            if (selectedSticker) {
              onChangeProject(
                {
                  ...project,
                  stickerLayers: project.stickerLayers.map((s) =>
                    s.id === selectedSticker.id ? { ...s, color: col } : s
                  ),
                },
                false
              );
            } else if (selectedText) {
              onChangeProject(
                {
                  ...project,
                  textLayers: project.textLayers.map((t) =>
                    t.id === selectedText.id ? { ...t, color: col } : t
                  ),
                },
                false
              );
            } else {
              onChangeProject({ ...project, backgroundColor: col }, false);
            }
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'borderShadow' && (
        <BorderShadowSheet
          value={
            selectedSticker
              ? {
                  borderColor: selectedSticker.strokeColor || '#FFFFFF',
                  borderWidth: selectedSticker.borderWidth ?? 0,
                  shadowColor: selectedSticker.shadowColor || '#000000',
                  shadowBlur: selectedSticker.shadowBlur ?? 0,
                }
              : selectedClip?.borderShadow || {
                  borderColor: '#FFFFFF',
                  borderWidth: 0,
                  shadowColor: '#000000',
                  shadowBlur: 0,
                }
          }
          onChange={(bs) => {
            if (selectedSticker) {
              onChangeProject(
                {
                  ...project,
                  stickerLayers: project.stickerLayers.map((s) =>
                    s.id === selectedSticker.id
                      ? {
                          ...s,
                          strokeColor: bs.borderColor,
                          borderWidth: bs.borderWidth,
                          shadowColor: bs.shadowColor,
                          shadowBlur: bs.shadowBlur,
                        }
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
                    c.id === selectedClip.id ? { ...c, borderShadow: bs } : c
                  ),
                },
                false
              );
            }
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'draw' && (
        <DrawSheet
          currentTime={currentTime}
          onSaveDrawing={(layer) => {
            onChangeProject(
              {
                ...project,
                drawingLayers: [...(project.drawingLayers || []), layer],
              },
              true
            );
            setSelection({ kind: 'drawing', id: layer.id });
          }}
          onClose={() => setActiveSheet('none')}
        />
      )}

      {activeSheet === 'keyframe' &&
        (selectedClip || selectedText || selectedSticker || selectedDrawing || activeMainClipAtPlayhead) && (() => {
          const target =
            selectedText ||
            selectedSticker ||
            selectedDrawing ||
            selectedClip ||
            activeMainClipAtPlayhead!;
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
              onUpdateTransform={(t) => updateTargetTransform(t)}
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
                } else if (selectedDrawing && target.id === selectedDrawing.id) {
                  onChangeProject(
                    {
                      ...project,
                      drawingLayers: (project.drawingLayers || []).map((x) =>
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
              onUpdateBlendMode={(bm: BlendMode) => {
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

      {/* Default Alight Motion 3-Row Action Grid matching Screenshot 1 */}
      {activeSheet === 'none' && (
        <div className="bg-[#121420] border-t border-white/8 p-2.5 space-y-2 shrink-0">
          {/* Row 1: Speed, Trim Left, Split, Trim Right, Volume */}
          <div className="grid grid-cols-5 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setKeyframeInitialTab('speed');
                setActiveSheet('keyframe');
              }}
              title="Speed & Velocity"
              className="h-11 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Gauge className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleTrimEdge('left')}
              title="Trim Left to Playhead"
              className="h-11 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <ArrowLeftToLine className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleSplitAtPlayhead}
              title="Split Clip (S)"
              className="h-11 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => handleTrimEdge('right')}
              title="Trim Right to Playhead"
              className="h-11 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              <ArrowRightToLine className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('audio')}
              title="Audio & Volume"
              className="h-11 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex items-center justify-center text-slate-200 cursor-pointer"
            >
              {selectedAudio?.muted || selectedClip?.muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Row 2: Color & Fill, Border & Shadow, Opacity & Blending */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() =>
                selectedClip && !selectedSticker && !selectedText
                  ? setActiveSheet('filters')
                  : setActiveSheet('colorFill')
              }
              className="py-2.5 px-2 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1.5 cursor-pointer"
            >
              <PaintBucket className="w-4 h-4 text-slate-200" />
              <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                Color & Fill
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('borderShadow')}
              className="py-2.5 px-2 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1.5 cursor-pointer"
            >
              <SquareDashedBottom className="w-4 h-4 text-slate-200" />
              <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                Border & Shadow
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setKeyframeInitialTab('mask');
                setActiveSheet('keyframe');
              }}
              className="py-2.5 px-2 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1.5 cursor-pointer"
            >
              <Droplet className="w-4 h-4 text-slate-200" />
              <span className="text-[11px] font-medium text-slate-300 truncate max-w-full">
                Opacity & Blending
              </span>
            </button>
          </div>

          {/* Row 3: Move & Transform, Edit shape/Text, Animate, Effects */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setKeyframeInitialTab('transform');
                setActiveSheet('keyframe');
              }}
              className="py-2.5 px-1.5 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Move className="w-4 h-4 text-slate-200" />
              <span className="text-[10px] font-medium text-slate-300 text-center leading-tight">
                Move & Transform
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedText) setActiveSheet('text');
                else if (selectedSticker) setActiveSheet('stickers');
                else setActiveSheet('filters');
              }}
              className="py-2.5 px-1.5 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Shapes className="w-4 h-4 text-slate-200" />
              <span className="text-[10px] font-medium text-slate-300 text-center leading-tight">
                {selectedText ? 'Edit text' : selectedClip ? 'Color Filter' : 'Edit shape'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setKeyframeInitialTab('curve');
                setActiveSheet('keyframe');
              }}
              className="py-2.5 px-1.5 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Star className="w-4 h-4 text-slate-200" />
              <span className="text-[10px] font-medium text-slate-300 text-center leading-tight">
                Animate
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSheet('effectsBrowser')}
              className="py-2.5 px-1.5 rounded-xl bg-[#1A1D2E] hover:bg-[#22263C] flex flex-col items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#00E676]" />
              <span className="text-[10px] font-medium text-slate-200 text-center leading-tight">
                Effects
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
