export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5';
export type ExportResolution = '720P' | '1080P' | '2K' | '4K';
export type ExportFps = 24 | 30 | 60;
export type ExportFormat = 'MP4' | 'WEBM' | 'GIF';

export type AppScreen =
  | 'home'
  | 'projects'
  | 'explore'
  | 'me'
  | 'import'
  | 'editor'
  | 'export'
  | 'exportComplete'
  | 'settings'
  | 'shortcuts';

export type BlendMode =
  | 'normal'
  | 'screen'
  | 'multiply'
  | 'overlay'
  | 'add'
  | 'difference';

export type MaskShape = 'none' | 'linear' | 'circle' | 'rectangle' | 'mirror';

export type VelocityCurveType =
  | 'normal'
  | 'hero'
  | 'bullet'
  | 'montage'
  | 'flashIn'
  | 'flashOut';

export type EasingPreset =
  | 'linear'
  | 'easeIn'
  | 'easeOut'
  | 'easeInOut'
  | 'overshoot'
  | 'snap'
  | 'custom';

export interface BezierEasing {
  preset: EasingPreset;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
}

export interface TransformState {
  x: number; // normalized -1 to 1 (0 = center)
  y: number; // normalized -1 to 1 (0 = center)
  scale: number; // 1 = 100%
  rotation: number; // degrees
  opacity: number; // 0 to 1
}

export interface Keyframe {
  id: string;
  time: number; // seconds relative to clip startTime
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  easing: BezierEasing;
}

export type TransitionType =
  | 'none'
  | 'fade'
  | 'zoomIn'
  | 'zoomOut'
  | 'slideLeft'
  | 'slideRight'
  | 'slideUp'
  | 'spin'
  | 'flashWhite'
  | 'glitchWipe';

export interface TransitionConfig {
  type: TransitionType;
  duration: number; // seconds
}

export type FilterPreset =
  | 'none'
  | 'cinematic'
  | 'warm'
  | 'cold'
  | 'bw'
  | 'vintage'
  | 'film'
  | 'cyber'
  | 'golden';

export interface FilterConfig {
  preset: FilterPreset;
  brightness: number; // -50 to 50 (0 = default, UI shows 50% as neutral)
  contrast: number; // -50 to 50
  saturation: number; // -50 to 50
  temperature: number; // -50 to 50
  vignette: number; // 0 to 100
}

export interface MaskConfig {
  shape: MaskShape;
  feather: number; // 0 to 100
  invert: boolean;
  size: number; // 0.1 to 1.5
  angle: number; // degrees
}

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string; // hex color
  tolerance: number; // 0 to 100
  softness: number; // 0 to 100
}

export type EffectType =
  | 'glow'
  | 'shake'
  | 'flash'
  | 'rgbSplit'
  | 'blur'
  | 'neon'
  | 'dreamy'
  | 'distortion'
  | 'vhs';

export interface EffectLayer {
  id: string;
  name: string;
  category: 'Trending' | 'Basic' | 'Glitch' | 'Blur';
  effectType: EffectType;
  startTime: number;
  duration: number;
  intensity: number; // 0 to 100
  applyToAll: boolean;
}

export type TextAnimationType =
  | 'none'
  | 'neon'
  | 'typewriter'
  | 'bounce'
  | 'fade'
  | 'slideUp'
  | 'glitch'
  | 'wave';

export interface TextLayer {
  id: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: 'left' | 'center' | 'right';
  animation: TextAnimationType;
  outlineColor: string;
  outlineWidth: number;
  shadowBlur: number;
  bgColor: string;
  startTime: number;
  duration: number;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
}

export type ShapeType = 'rect' | 'circle' | 'star' | 'heart' | 'triangle' | 'arrow';

export interface StickerLayer {
  id: string;
  kind: 'emoji' | 'shape' | 'image';
  value: string; // emoji char, shape name, or image dataURL/path
  shapeType?: ShapeType;
  color: string;
  strokeColor: string;
  animated: boolean;
  animationStyle: 'pulse' | 'spin' | 'float' | 'bounce';
  startTime: number;
  duration: number;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
}

export interface VideoClip {
  id: string;
  assetId: string;
  type: 'video' | 'image';
  name: string;
  src: string;
  thumbnailUrl: string;
  track: 'main' | 'overlay';
  startTime: number;
  duration: number;
  sourceDuration: number;
  trimStart: number;
  speed: number;
  velocityCurve: VelocityCurveType;
  volume: number; // 0 to 100
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
  reverse: boolean;
  transitionIn: TransitionConfig;
  filter: FilterConfig;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
  mask: MaskConfig;
  chromaKey: ChromaKeyConfig;
  motionBlur: number; // 0 to 100
}

export interface AudioClip {
  id: string;
  assetId: string;
  name: string;
  src: string;
  startTime: number;
  duration: number;
  sourceDuration: number;
  trimStart: number;
  volume: number; // 0 to 100
  fadeIn: number;
  fadeOut: number;
  muted: boolean;
  waveform: number[];
  beatMarkers: number[];
}

export interface MediaAsset {
  id: string;
  name: string;
  type: 'video' | 'image' | 'audio';
  src: string;
  thumbnailUrl: string;
  duration: number;
  width?: number;
  height?: number;
  waveform?: number[];
  isSample?: boolean;
}

export interface VideoProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  resolution: ExportResolution;
  fps: ExportFps;
  clips: VideoClip[];
  audioClips: AudioClip[];
  textLayers: TextLayer[];
  stickerLayers: StickerLayer[];
  effectLayers: EffectLayer[];
  thumbnailUrl: string;
  updatedAt: number;
}

export interface AppSettings {
  defaultFps: ExportFps;
  defaultResolution: ExportResolution;
  autoSave: boolean;
  hardwareAcceleration: boolean;
  previewQuality: 'high' | 'balanced';
}

export type ActiveSheet =
  | 'none'
  | 'effects'
  | 'transitions'
  | 'text'
  | 'stickers'
  | 'filters'
  | 'audio'
  | 'keyframe'
  | 'speed'
  | 'mask'
  | 'chroma';

export type SelectionTarget =
  | { kind: 'clip'; id: string }
  | { kind: 'text'; id: string }
  | { kind: 'sticker'; id: string }
  | { kind: 'effect'; id: string }
  | { kind: 'audio'; id: string }
  | null;
