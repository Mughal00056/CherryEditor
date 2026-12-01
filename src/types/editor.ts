export type AspectRatio = '9:16' | '16:9' | '1:1' | '4:5' | '21:9' | 'custom';
export type ExportResolution = '720P' | '1080P' | '2K' | '4K';
export type ExportFps = number; // 1..120 (presets 24, 30, 60, 120)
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
  duration: number;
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
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  vignette: number;
}

export interface MaskConfig {
  shape: MaskShape;
  feather: number;
  invert: boolean;
  size: number;
  angle: number;
}

export interface ChromaKeyConfig {
  enabled: boolean;
  color: string;
  tolerance: number;
  softness: number;
}

export interface LayerBorderShadow {
  borderColor: string;
  borderWidth: number;
  shadowColor: string;
  shadowBlur: number;
}

export type EffectSource =
  | 'All'
  | 'After Effects'
  | 'Alight Motion'
  | 'CapCut'
  | 'Nodevideo';

export type EffectCategory =
  | 'My effects'
  | 'Color'
  | 'Magic Bullet Looks'
  | 'Blur'
  | 'Time'
  | 'Distortion'
  | 'Stylize'
  | 'Cutout'
  | 'Procedural'
  | 'Repeat'
  | 'Transform'
  | '3D'
  | 'Drawing'
  | 'Text'
  | 'Audio'
  | 'Opacity'
  | 'Transition'
  | 'Other'
  | 'CapCut'
  | 'Custom'
  | 'Expressao'
  | 'Generate'
  | 'Motion'
  | 'Nodevideo';

export type EffectType =
  | 'glow'
  | 'deepGlow'
  | 'shake'
  | 'flash'
  | 'rgbSplit'
  | 'blur'
  | 'directionalBlur'
  | 'radialBlur'
  | 'neon'
  | 'dreamy'
  | 'distortion'
  | 'waveWarp'
  | 'swirl'
  | 'pinchBulge'
  | 'pixelate'
  | 'vhs'
  | 'crtScanlines'
  | 'tiles'
  | 'kaleidoscope'
  | 'oscillate'
  | 'pulseZoom'
  | 'tilt3d'
  | 'mojoLook'
  | 'tealOrange'
  | 'halftone'
  | 'posterize'
  | 'invertColor'
  | 'hueShift'
  | 'duotone'
  | 'vignetteFx'
  | 'lightLeak'
  | 'filmGrain'
  | 'starfield'
  | 'edgeSketch'
  | 'wiggleExpr'
  | 'echoTrail'
  | 'lumaFade'
  | 'glitchSlice';

export interface EffectLayer {
  id: string;
  name: string;
  category: EffectCategory | string;
  source?: EffectSource;
  effectType: EffectType;
  startTime: number;
  duration: number;
  intensity: number; // 0 to 100
  frequency?: number; // 0 to 100 (param 2)
  angle?: number; // 0 to 360 (param 3)
  applyToAll: boolean;
  visible?: boolean;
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
  visible?: boolean;
  locked?: boolean;
}

export type ShapeType = 'rect' | 'circle' | 'star' | 'heart' | 'triangle' | 'arrow';

export interface StickerLayer {
  id: string;
  kind: 'emoji' | 'shape' | 'image';
  value: string;
  shapeType?: ShapeType;
  color: string;
  strokeColor: string;
  borderWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  animated: boolean;
  animationStyle: 'pulse' | 'spin' | 'float' | 'bounce';
  startTime: number;
  duration: number;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
  visible?: boolean;
  locked?: boolean;
}

export interface DrawingStroke {
  points: { x: number; y: number }[]; // normalized -1..1
  color: string;
  width: number;
}

export interface DrawingLayer {
  id: string;
  name: string;
  strokes: DrawingStroke[];
  startTime: number;
  duration: number;
  transform: TransformState;
  keyframes: Keyframe[];
  blendMode: BlendMode;
  visible?: boolean;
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
  volume: number;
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
  motionBlur: number;
  borderShadow?: LayerBorderShadow;
  visible?: boolean;
  locked?: boolean;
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
  volume: number;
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
  customWidth?: number;
  customHeight?: number;
  backgroundColor?: string;
  resolution: ExportResolution;
  fps: ExportFps;
  clips: VideoClip[];
  audioClips: AudioClip[];
  textLayers: TextLayer[];
  stickerLayers: StickerLayer[];
  drawingLayers?: DrawingLayer[];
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
  | 'addLayer'
  | 'effectsBrowser'
  | 'effects'
  | 'transitions'
  | 'text'
  | 'stickers'
  | 'filters'
  | 'audio'
  | 'keyframe'
  | 'colorFill'
  | 'borderShadow'
  | 'draw'
  | 'speed'
  | 'mask'
  | 'chroma';

export type SelectionTarget =
  | { kind: 'clip'; id: string }
  | { kind: 'text'; id: string }
  | { kind: 'sticker'; id: string }
  | { kind: 'drawing'; id: string }
  | { kind: 'effect'; id: string }
  | { kind: 'audio'; id: string }
  | null;
