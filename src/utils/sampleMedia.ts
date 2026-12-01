import {
  AspectRatio,
  AudioClip,
  FilterConfig,
  MediaAsset,
  VideoClip,
  VideoProject,
} from '../types/editor';
import { createEasing } from './easing';
import { synthesizePresetTrack } from './audioSynth';

export const GENERATED_IMAGES = {
  cherryHero: '/src/assets/images/cherry_anime_hero_1796129012833.jpg',
  animeNeon: '/src/assets/images/anime_neon_edit_1796129012618.jpg',
  travelSunset: '/src/assets/images/travel_sunset_vlog_1796129014147.jpg',
  sakuraBloom: '/src/assets/images/sakura_bloom_scene_1796129013815.jpg',
  neonHeart: '/src/assets/images/neon_heart_fx_1796129013807.jpg',
};

export const DEFAULT_FILTER: FilterConfig = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  vignette: 0,
};

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function getDimensionsForProject(
  aspectRatio: AspectRatio,
  resolution: '720P' | '1080P' | '2K' | '4K',
  previewScale = 1,
  customWidth?: number,
  customHeight?: number
): { width: number; height: number } {
  if (aspectRatio === 'custom' && customWidth && customHeight) {
    const sw = Math.max(2, Math.round((customWidth * previewScale) / 2) * 2);
    const sh = Math.max(2, Math.round((customHeight * previewScale) / 2) * 2);
    return { width: sw, height: sh };
  }

  const baseShort =
    resolution === '4K'
      ? 2160
      : resolution === '2K'
      ? 1440
      : resolution === '1080P'
      ? 1080
      : 720;

  let w = baseShort;
  let h = baseShort;

  if (aspectRatio === '9:16') {
    w = baseShort;
    h = Math.round((baseShort * 16) / 9);
  } else if (aspectRatio === '16:9') {
    w = Math.round((baseShort * 16) / 9);
    h = baseShort;
  } else if (aspectRatio === '21:9') {
    w = Math.round((baseShort * 21) / 9);
    h = baseShort;
  } else if (aspectRatio === '4:5') {
    w = baseShort;
    h = Math.round((baseShort * 5) / 4);
  } else {
    w = baseShort;
    h = baseShort;
  }

  const sw = Math.max(2, Math.round((w * previewScale) / 2) * 2);
  const sh = Math.max(2, Math.round((h * previewScale) / 2) * 2);
  return { width: sw, height: sh };
}

export const SAMPLE_VISUAL_ASSETS: MediaAsset[] = [
  {
    id: 'sample_cherry_hero',
    name: 'Crimson_Blade_Anime.jpg',
    type: 'image',
    src: GENERATED_IMAGES.cherryHero,
    thumbnailUrl: GENERATED_IMAGES.cherryHero,
    duration: 4,
    width: 1280,
    height: 720,
    isSample: true,
  },
  {
    id: 'sample_anime_neon',
    name: 'NeoTokyo_Rain.jpg',
    type: 'image',
    src: GENERATED_IMAGES.animeNeon,
    thumbnailUrl: GENERATED_IMAGES.animeNeon,
    duration: 4,
    width: 720,
    height: 1280,
    isSample: true,
  },
  {
    id: 'sample_sakura_bloom',
    name: 'Sakura_Stream.jpg',
    type: 'image',
    src: GENERATED_IMAGES.sakuraBloom,
    thumbnailUrl: GENERATED_IMAGES.sakuraBloom,
    duration: 4,
    width: 720,
    height: 1280,
    isSample: true,
  },
  {
    id: 'sample_travel_sunset',
    name: 'Alpine_Sunset.jpg',
    type: 'image',
    src: GENERATED_IMAGES.travelSunset,
    thumbnailUrl: GENERATED_IMAGES.travelSunset,
    duration: 4,
    width: 1280,
    height: 720,
    isSample: true,
  },
  {
    id: 'sample_neon_heart',
    name: 'Neon_Heart_Vortex.jpg',
    type: 'image',
    src: GENERATED_IMAGES.neonHeart,
    thumbnailUrl: GENERATED_IMAGES.neonHeart,
    duration: 4,
    width: 1280,
    height: 720,
    isSample: true,
  },
];

let cachedAudioAssets: MediaAsset[] | null = null;

export async function getSampleAudioAssets(): Promise<MediaAsset[]> {
  if (cachedAudioAssets) return cachedAudioAssets;

  const [t1, t2, t3] = await Promise.all([
    synthesizePresetTrack('crimsonPulse', 16),
    synthesizePresetTrack('neonPhonk', 16),
    synthesizePresetTrack('lofiDrift', 16),
  ]);

  cachedAudioAssets = [
    {
      id: 'sample_audio_crimson',
      name: 'Cherry_Pulse_120BPM.wav',
      type: 'audio',
      src: t1.url,
      thumbnailUrl: '',
      duration: 16,
      waveform: t1.waveform,
      isSample: true,
    },
    {
      id: 'sample_audio_phonk',
      name: 'Neon_Velocity_132BPM.wav',
      type: 'audio',
      src: t2.url,
      thumbnailUrl: '',
      duration: 16,
      waveform: t2.waveform,
      isSample: true,
    },
    {
      id: 'sample_audio_lofi',
      name: 'Sakura_Drift_88BPM.wav',
      type: 'audio',
      src: t3.url,
      thumbnailUrl: '',
      duration: 16,
      waveform: t3.waveform,
      isSample: true,
    },
  ];
  return cachedAudioAssets;
}

export function createClipFromAsset(
  asset: MediaAsset,
  startTime: number,
  track: 'main' | 'overlay' = 'main'
): VideoClip {
  const dur = asset.type === 'image' ? 4 : Math.max(1, asset.duration || 5);
  return {
    id: uid('clip'),
    assetId: asset.id,
    type: asset.type === 'video' ? 'video' : 'image',
    name: asset.name,
    src: asset.src,
    thumbnailUrl: asset.thumbnailUrl || asset.src,
    track,
    startTime,
    duration: dur,
    sourceDuration: dur,
    trimStart: 0,
    speed: 1,
    velocityCurve: 'normal',
    volume: 100,
    fadeIn: 0,
    fadeOut: 0,
    muted: false,
    reverse: false,
    transitionIn: { type: 'none', duration: 0.6 },
    filter: { ...DEFAULT_FILTER },
    transform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
    keyframes: [],
    blendMode: 'normal',
    mask: { shape: 'none', feather: 12, invert: false, size: 0.75, angle: 0 },
    chromaKey: { enabled: false, color: '#00ff00', tolerance: 32, softness: 12 },
    motionBlur: 0,
    borderShadow: {
      borderColor: '#FFFFFF',
      borderWidth: 0,
      shadowColor: '#000000',
      shadowBlur: 0,
    },
    visible: true,
    locked: false,
  };
}

export function createAudioClipFromAsset(
  asset: MediaAsset,
  startTime = 0
): AudioClip {
  return {
    id: uid('audio'),
    assetId: asset.id,
    name: asset.name,
    src: asset.src,
    startTime,
    duration: Math.min(16, asset.duration || 12),
    sourceDuration: asset.duration || 12,
    trimStart: 0,
    volume: 85,
    fadeIn: 0.3,
    fadeOut: 0.5,
    muted: false,
    waveform:
      asset.waveform ||
      Array.from({ length: 48 }, (_, i) => 0.25 + 0.65 * Math.abs(Math.sin(i * 0.5))),
    beatMarkers: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5],
  };
}

export interface EditorTemplate {
  id: string;
  title: string;
  category: 'Trending' | 'Anime' | 'Vlog' | 'Velocity';
  durationLabel: string;
  aspectRatio: AspectRatio;
  thumbnailUrl: string;
  description: string;
}

export const EDITOR_TEMPLATES: EditorTemplate[] = [
  {
    id: 'tpl_crimson_anime',
    title: 'Crimson Anime Velocity',
    category: 'Anime',
    durationLabel: '00:12',
    aspectRatio: '9:16',
    thumbnailUrl: GENERATED_IMAGES.cherryHero,
    description: 'Keyframed zoom punch, Glow (AE) & 120BPM synth beat',
  },
  {
    id: 'tpl_neon_cyber',
    title: 'Neo-Tokyo Glitch Edit',
    category: 'Velocity',
    durationLabel: '00:10',
    aspectRatio: '9:16',
    thumbnailUrl: GENERATED_IMAGES.animeNeon,
    description: 'RGB split, Neon text animation & Alight Snap easing',
  },
  {
    id: 'tpl_travel_vlog',
    title: 'Golden Alpine Vlog',
    category: 'Vlog',
    durationLabel: '00:12',
    aspectRatio: '16:9',
    thumbnailUrl: GENERATED_IMAGES.travelSunset,
    description: 'Magic Bullet warm LUT, smooth Slide Left & Lo-Fi beat',
  },
  {
    id: 'tpl_sakura_dream',
    title: 'Sakura Dream Motion',
    category: 'Trending',
    durationLabel: '00:10',
    aspectRatio: '9:16',
    thumbnailUrl: GENERATED_IMAGES.sakuraBloom,
    description: 'Dreamy halation bloom, Overshoot keyframes & sakura vibe',
  },
  {
    id: 'tpl_neon_heart',
    title: 'Heart Vortex Beat Sync',
    category: 'Trending',
    durationLabel: '00:08',
    aspectRatio: '9:16',
    thumbnailUrl: GENERATED_IMAGES.neonHeart,
    description: 'Pulse distortion, animated stickers & strobe flash',
  },
];

export async function buildTemplateProject(templateId: string): Promise<VideoProject> {
  const audioAssets = await getSampleAudioAssets();
  const crimsonAudio = audioAssets[0];
  const phonkAudio = audioAssets[1];
  const lofiAudio = audioAssets[2];

  if (templateId === 'tpl_travel_vlog') {
    const c1 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[3], 0, 'main');
    c1.duration = 5;
    c1.filter = { ...DEFAULT_FILTER, preset: 'warm', contrast: 12, saturation: 10, vignette: 25 };
    c1.keyframes = [
      { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: createEasing('linear') },
      { id: uid('kf'), time: 5, x: 0, y: 0, scale: 1.12, rotation: 0, opacity: 1, easing: createEasing('easeInOut') },
    ];
    const c2 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[2], 5, 'main');
    c2.duration = 5;
    c2.transitionIn = { type: 'slideLeft', duration: 0.7 };
    c2.filter = { ...DEFAULT_FILTER, preset: 'cinematic', contrast: 15, vignette: 20 };

    return {
      id: uid('proj'),
      title: 'Golden Alpine Vlog',
      aspectRatio: '16:9',
      backgroundColor: '#000000',
      resolution: '1080P',
      fps: 60,
      clips: [c1, c2],
      audioClips: [{ ...createAudioClipFromAsset(lofiAudio, 0), duration: 10 }],
      textLayers: [
        {
          id: uid('txt'),
          text: 'ALPINE SUNSET',
          fontFamily: 'Playfair Display',
          fontSize: 44,
          color: '#FFFFFF',
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          animation: 'fade',
          outlineColor: '#000000',
          outlineWidth: 2,
          shadowBlur: 12,
          bgColor: 'transparent',
          startTime: 0.5,
          duration: 4.5,
          transform: { x: 0, y: 0.25, scale: 1, rotation: 0, opacity: 1 },
          keyframes: [],
          blendMode: 'normal',
          visible: true,
        },
      ],
      stickerLayers: [],
      drawingLayers: [],
      effectLayers: [
        {
          id: uid('fx'),
          name: 'Dreamy Halation',
          category: 'Blur',
          source: 'Nodevideo',
          effectType: 'dreamy',
          startTime: 0,
          duration: 10,
          intensity: 40,
          applyToAll: true,
          visible: true,
        },
      ],
      thumbnailUrl: GENERATED_IMAGES.travelSunset,
      updatedAt: Date.now(),
    };
  }

  if (templateId === 'tpl_neon_cyber') {
    const c1 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[1], 0, 'main');
    c1.duration = 4;
    c1.filter = { ...DEFAULT_FILTER, preset: 'cyber', contrast: 18, saturation: 20, vignette: 30 };
    c1.keyframes = [
      { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.35, rotation: -3, opacity: 1, easing: createEasing('linear') },
      { id: uid('kf'), time: 1.2, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: createEasing('snap') },
      { id: uid('kf'), time: 4.0, x: 0, y: 0, scale: 1.08, rotation: 2, opacity: 1, easing: createEasing('easeOut') },
    ];
    const c2 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[4], 4, 'main');
    c2.duration = 4;
    c2.transitionIn = { type: 'glitchWipe', duration: 0.6 };

    return {
      id: uid('proj'),
      title: 'Neo-Tokyo Glitch Edit',
      aspectRatio: '9:16',
      backgroundColor: '#000000',
      resolution: '1080P',
      fps: 60,
      clips: [c1, c2],
      audioClips: [{ ...createAudioClipFromAsset(phonkAudio, 0), duration: 8 }],
      textLayers: [
        {
          id: uid('txt'),
          text: 'NEO TOKYO',
          fontFamily: 'Oswald',
          fontSize: 52,
          color: '#00E676',
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          animation: 'glitch',
          outlineColor: '#7C5CFF',
          outlineWidth: 3,
          shadowBlur: 18,
          bgColor: 'transparent',
          startTime: 0.3,
          duration: 3.5,
          transform: { x: 0, y: -0.25, scale: 1, rotation: 0, opacity: 1 },
          keyframes: [],
          blendMode: 'normal',
          visible: true,
        },
      ],
      stickerLayers: [],
      drawingLayers: [],
      effectLayers: [
        {
          id: uid('fx'),
          name: 'RGB Split',
          category: 'Stylize',
          source: 'CapCut',
          effectType: 'rgbSplit',
          startTime: 0,
          duration: 8,
          intensity: 65,
          applyToAll: true,
          visible: true,
        },
      ],
      thumbnailUrl: GENERATED_IMAGES.animeNeon,
      updatedAt: Date.now(),
    };
  }

  const c1 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[0], 0, 'main');
  c1.duration = 4.5;
  c1.filter = { ...DEFAULT_FILTER, preset: 'cinematic', contrast: 14, saturation: 12, vignette: 35 };
  c1.keyframes = [
    { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.45, rotation: -4, opacity: 1, easing: createEasing('linear') },
    { id: uid('kf'), time: 1.1, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: createEasing('overshoot') },
    { id: uid('kf'), time: 4.5, x: 0, y: 0, scale: 1.15, rotation: 1.5, opacity: 1, easing: createEasing('easeInOut') },
  ];

  const c2 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[1], 4.5, 'main');
  c2.duration = 4.5;
  c2.transitionIn = { type: 'zoomIn', duration: 0.65 };
  c2.keyframes = [
    { id: uid('kf'), time: 0, x: 0, y: 0, scale: 1.2, rotation: 0, opacity: 1, easing: createEasing('linear') },
    { id: uid('kf'), time: 4.5, x: 0, y: 0, scale: 1.0, rotation: 0, opacity: 1, easing: createEasing('easeOut') },
  ];

  const c3 = createClipFromAsset(SAMPLE_VISUAL_ASSETS[4], 9.0, 'main');
  c3.duration = 3.0;
  c3.transitionIn = { type: 'flashWhite', duration: 0.5 };

  return {
    id: uid('proj'),
    title: templateId === 'tpl_sakura_dream' ? 'Sakura Dream Motion' : 'My Edit Project',
    aspectRatio: '9:16',
    backgroundColor: '#000000',
    resolution: '1080P',
    fps: 60,
    clips:
      templateId === 'tpl_sakura_dream'
        ? [createClipFromAsset(SAMPLE_VISUAL_ASSETS[2], 0, 'main'), c3]
        : [c1, c2, c3],
    audioClips: [
      {
        ...createAudioClipFromAsset(crimsonAudio, 0),
        duration: 12,
      },
    ],
    textLayers: [
      {
        id: uid('txt'),
        text: 'Cherry Editor',
        fontFamily: 'Poppins',
        fontSize: 44,
        color: '#FFFFFF',
        bold: true,
        italic: false,
        underline: false,
        align: 'center',
        animation: 'neon',
        outlineColor: '#FF1744',
        outlineWidth: 3,
        shadowBlur: 20,
        bgColor: 'transparent',
        startTime: 0.4,
        duration: 4.5,
        transform: { x: 0, y: 0.28, scale: 1, rotation: 0, opacity: 1 },
        keyframes: [],
        blendMode: 'normal',
        visible: true,
      },
    ],
    stickerLayers: [
      {
        id: uid('stk'),
        kind: 'shape',
        value: 'circle',
        shapeType: 'circle',
        color: '#F5C938',
        strokeColor: '#FFFFFF',
        borderWidth: 0,
        shadowColor: '#000000',
        shadowBlur: 0,
        animated: false,
        animationStyle: 'float',
        startTime: 0.5,
        duration: 4,
        transform: { x: 0, y: -0.2, scale: 0.9, rotation: 0, opacity: 1 },
        keyframes: [],
        blendMode: 'normal',
        visible: true,
      },
    ],
    drawingLayers: [],
    effectLayers: [
      {
        id: uid('fx'),
        name: 'Glow (AE)',
        category: 'Stylize',
        source: 'After Effects',
        effectType: 'glow',
        startTime: 0.8,
        duration: 5.5,
        intensity: 75,
        frequency: 50,
        angle: 0,
        applyToAll: false,
        visible: true,
      },
    ],
    thumbnailUrl:
      templateId === 'tpl_sakura_dream'
        ? GENERATED_IMAGES.sakuraBloom
        : templateId === 'tpl_neon_heart'
        ? GENERATED_IMAGES.neonHeart
        : GENERATED_IMAGES.cherryHero,
    updatedAt: Date.now(),
  };
}

export function getProjectDuration(project: VideoProject): number {
  let maxEnd = 0;
  for (const c of project.clips) {
    maxEnd = Math.max(maxEnd, c.startTime + c.duration);
  }
  for (const a of project.audioClips) {
    maxEnd = Math.max(maxEnd, a.startTime + a.duration);
  }
  for (const t of project.textLayers) {
    maxEnd = Math.max(maxEnd, t.startTime + t.duration);
  }
  for (const s of project.stickerLayers) {
    maxEnd = Math.max(maxEnd, s.startTime + s.duration);
  }
  for (const d of project.drawingLayers || []) {
    maxEnd = Math.max(maxEnd, d.startTime + d.duration);
  }
  for (const e of project.effectLayers) {
    maxEnd = Math.max(maxEnd, e.startTime + e.duration);
  }
  return Math.max(4, Number(maxEnd.toFixed(2)));
}
