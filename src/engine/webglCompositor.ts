import {
  BlendMode,
  ChromaKeyConfig,
  EffectLayer,
  FilterConfig,
  MaskConfig,
  ShapeType,
  StickerLayer,
  TextLayer,
  VideoClip,
  VideoProject,
} from '../types/editor';
import {
  evaluateVelocityProgress,
  interpolateTransformAtTime,
} from '../utils/easing';

const VERT_SHADER = `
  attribute vec2 a_position;
  attribute vec2 a_texCoord;
  varying vec2 v_texCoord;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
  }
`;

// Real-time GLSL Post-Processing + Shader Effects + Color Grading + Transitions
const FRAG_SHADER = `
  precision mediump float;
  varying vec2 v_texCoord;
  uniform sampler2D u_texture;
  uniform vec2 u_resolution;
  uniform float u_time;

  // Color grading uniforms
  uniform float u_brightness;
  uniform float u_contrast;
  uniform float u_saturation;
  uniform float u_temperature;
  uniform float u_vignette;
  uniform int u_filterPreset;

  // Shader effect intensities (0..1)
  uniform float u_glow;
  uniform float u_shake;
  uniform float u_flash;
  uniform float u_rgbSplit;
  uniform float u_blur;
  uniform float u_neon;
  uniform float u_dreamy;
  uniform float u_distortion;
  uniform float u_vhs;
  uniform float u_motionBlur;

  // Chroma key
  uniform float u_chromaEnabled;
  uniform vec3 u_chromaColor;
  uniform float u_chromaTolerance;

  // Transition flash
  uniform float u_flashWhite;

  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec3 adjustSaturation(vec3 color, float sat) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    return mix(vec3(luma), color, 1.0 + sat);
  }

  void main() {
    vec2 uv = v_texCoord;

    // 1. Shake displacement
    if (u_shake > 0.001) {
      float sx = sin(u_time * 47.0) * 0.018 * u_shake;
      float sy = cos(u_time * 53.0) * 0.018 * u_shake;
      uv += vec2(sx, sy);
    }

    // 2. Wave / Ripple Distortion
    if (u_distortion > 0.001) {
      uv.x += sin(uv.y * 18.0 + u_time * 6.0) * 0.025 * u_distortion;
      uv.y += cos(uv.x * 16.0 + u_time * 5.0) * 0.018 * u_distortion;
    }

    // 3. VHS horizontal jitter
    if (u_vhs > 0.001) {
      float lineNoise = rand(vec2(floor(uv.y * 180.0), floor(u_time * 24.0)));
      if (lineNoise > 0.92) {
        uv.x += (lineNoise - 0.92) * 0.18 * u_vhs;
      }
    }

    vec2 clampedUv = clamp(uv, 0.001, 0.999);
    vec4 baseSample = texture2D(u_texture, clampedUv);
    vec3 col = baseSample.rgb;

    // 4. RGB Split / Chromatic Aberration (also enhanced by VHS)
    float chromaOffset = u_rgbSplit * 0.018 + u_vhs * 0.007;
    if (chromaOffset > 0.0005) {
      float r = texture2D(u_texture, clamp(clampedUv + vec2(chromaOffset, 0.0), 0.001, 0.999)).r;
      float b = texture2D(u_texture, clamp(clampedUv - vec2(chromaOffset, 0.0), 0.001, 0.999)).b;
      col = vec3(r, col.g, b);
    }

    // 5. Multi-tap Blur / Motion Blur / Glow Bloom / Dreamy Halation
    float blurAmount = max(u_blur * 0.014, u_motionBlur * 0.01);
    if (blurAmount > 0.0005 || u_glow > 0.001 || u_dreamy > 0.001) {
      vec3 acc = vec3(0.0);
      float rad = max(blurAmount, max(u_glow * 0.009, u_dreamy * 0.011));
      acc += texture2D(u_texture, clamp(clampedUv + vec2(-rad, -rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2( rad, -rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2(-rad,  rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2( rad,  rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2(0.0, -rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2(0.0,  rad), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2(-rad, 0.0), 0.001, 0.999)).rgb;
      acc += texture2D(u_texture, clamp(clampedUv + vec2( rad, 0.0), 0.001, 0.999)).rgb;
      acc /= 8.0;

      if (blurAmount > 0.0005) {
        col = mix(col, acc, min(1.0, u_blur * 0.95 + u_motionBlur * 0.7));
      }
      if (u_glow > 0.001) {
        vec3 bright = max(acc - 0.35, 0.0) * 1.9;
        col += bright * u_glow * 1.15;
      }
      if (u_dreamy > 0.001) {
        col = mix(col, max(col, acc * 1.15), u_dreamy * 0.7);
      }
    }

    // 6. Neon Edge Glow
    if (u_neon > 0.001) {
      vec2 px = 2.0 / max(u_resolution, vec2(1.0));
      vec3 dx = texture2D(u_texture, clamp(clampedUv + vec2(px.x, 0.0), 0.001, 0.999)).rgb
              - texture2D(u_texture, clamp(clampedUv - vec2(px.x, 0.0), 0.001, 0.999)).rgb;
      vec3 dy = texture2D(u_texture, clamp(clampedUv + vec2(0.0, px.y), 0.001, 0.999)).rgb
              - texture2D(u_texture, clamp(clampedUv - vec2(0.0, px.y), 0.001, 0.999)).rgb;
      float edge = length(dx) + length(dy);
      vec3 neonTint = mix(vec3(1.0, 0.1, 0.35), vec3(0.1, 0.9, 1.0), uv.x);
      col += neonTint * edge * 2.2 * u_neon;
    }

    // 7. VHS Scanlines & Film Grain
    if (u_vhs > 0.001) {
      float scan = sin(uv.y * u_resolution.y * 1.2) * 0.08 * u_vhs;
      float grain = (rand(uv + fract(u_time)) - 0.5) * 0.14 * u_vhs;
      col = col - scan + grain;
    }

    // 8. Filter Presets
    if (u_filterPreset == 1) { // cinematic
      col = mix(col, vec3(col.r * 1.06, col.g * 1.01, col.b * 0.92), 0.7);
      col = (col - 0.5) * 1.12 + 0.5;
    } else if (u_filterPreset == 2) { // warm
      col.r *= 1.14;
      col.b *= 0.86;
    } else if (u_filterPreset == 3) { // cold
      col.r *= 0.86;
      col.b *= 1.18;
    } else if (u_filterPreset == 4) { // bw
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(g);
    } else if (u_filterPreset == 5) { // vintage
      col = vec3(
        dot(col, vec3(0.393, 0.769, 0.189)),
        dot(col, vec3(0.349, 0.686, 0.168)),
        dot(col, vec3(0.272, 0.534, 0.131))
      );
      col = mix(col, vec3(0.95, 0.88, 0.78), 0.08);
    } else if (u_filterPreset == 6) { // film
      col = (col - 0.5) * 1.08 + 0.52;
      col.g *= 1.03;
      col.b *= 0.95;
    } else if (u_filterPreset == 7) { // cyber
      col.r *= 1.15;
      col.g *= 0.92;
      col.b *= 1.25;
    } else if (u_filterPreset == 8) { // golden
      col.r *= 1.18;
      col.g *= 1.06;
      col.b *= 0.78;
    }

    // 9. Brightness, Contrast, Saturation, Temperature
    col += u_brightness;
    col = (col - 0.5) * (1.0 + u_contrast) + 0.5;
    col = adjustSaturation(col, u_saturation);
    col.r += u_temperature * 0.25;
    col.b -= u_temperature * 0.25;

    // 10. Flash Strobe & White Transition Flash
    if (u_flash > 0.001) {
      float pulse = pow(max(0.0, sin(u_time * 18.0)), 6.0);
      col += pulse * 0.85 * u_flash;
    }
    col = mix(col, vec3(1.0), clamp(u_flashWhite, 0.0, 1.0));

    // 11. Vignette
    if (u_vignette > 0.001) {
      float dist = distance(uv, vec2(0.5));
      float vig = smoothstep(0.85, 0.25, dist * (1.0 + u_vignette * 0.7));
      col *= mix(1.0, vig, u_vignette);
    }

    // 12. Chroma key (green/custom screen on main frame if enabled)
    float alpha = baseSample.a;
    if (u_chromaEnabled > 0.5) {
      float d = distance(col, u_chromaColor);
      if (d < u_chromaTolerance) {
        col = vec3(0.05, 0.05, 0.08);
      }
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
  }
`;

function mapBlendMode(mode: BlendMode): GlobalCompositeOperation {
  switch (mode) {
    case 'screen':
      return 'screen';
    case 'multiply':
      return 'multiply';
    case 'overlay':
      return 'overlay';
    case 'add':
      return 'lighter';
    case 'difference':
      return 'difference';
    default:
      return 'source-over';
  }
}

function mapFilterPresetIndex(preset: FilterConfig['preset']): number {
  switch (preset) {
    case 'cinematic':
      return 1;
    case 'warm':
      return 2;
    case 'cold':
      return 3;
    case 'bw':
      return 4;
    case 'vintage':
      return 5;
    case 'film':
      return 6;
    case 'cyber':
      return 7;
    case 'golden':
      return 8;
    default:
      return 0;
  }
}

function hexToRgbNorm(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0, 1, 0];
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

function drawVectorShape(
  ctx: CanvasRenderingContext2D,
  shape: ShapeType,
  size: number,
  fillColor: string,
  strokeColor: string
) {
  ctx.beginPath();
  const r = size / 2;
  if (shape === 'circle') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (shape === 'rect') {
    const rad = r * 0.25;
    ctx.roundRect(-r, -r * 0.72, size, size * 0.72, rad);
  } else if (shape === 'triangle') {
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.9, r * 0.8);
    ctx.lineTo(-r * 0.9, r * 0.8);
    ctx.closePath();
  } else if (shape === 'star') {
    const spikes = 5;
    for (let i = 0; i < spikes * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.44;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const px = Math.cos(angle) * rad;
      const py = Math.sin(angle) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'heart') {
    const s = r * 0.85;
    ctx.moveTo(0, s * 0.85);
    ctx.bezierCurveTo(-s * 1.4, s * 0.1, -s * 0.9, -s * 1.0, 0, -s * 0.35);
    ctx.bezierCurveTo(s * 0.9, -s * 1.0, s * 1.4, s * 0.1, 0, s * 0.85);
    ctx.closePath();
  } else if (shape === 'arrow') {
    ctx.moveTo(-r, -r * 0.28);
    ctx.lineTo(r * 0.15, -r * 0.28);
    ctx.lineTo(r * 0.15, -r * 0.7);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * 0.15, r * 0.7);
    ctx.lineTo(r * 0.15, r * 0.28);
    ctx.lineTo(-r, r * 0.28);
    ctx.closePath();
  }

  ctx.fillStyle = fillColor;
  ctx.fill();
  if (strokeColor && strokeColor !== 'transparent') {
    ctx.lineWidth = Math.max(2, size * 0.04);
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  }
}

function applyMaskClip(
  ctx: CanvasRenderingContext2D,
  mask: MaskConfig,
  w: number,
  h: number
) {
  if (mask.shape === 'none') return;
  ctx.beginPath();
  const minDim = Math.min(w, h);
  if (mask.shape === 'circle') {
    ctx.arc(0, 0, (minDim * 0.5) * mask.size, 0, Math.PI * 2);
  } else if (mask.shape === 'rectangle') {
    const rw = w * mask.size;
    const rh = h * mask.size;
    ctx.roundRect(-rw / 2, -rh / 2, rw, rh, 16);
  } else if (mask.shape === 'linear') {
    ctx.save();
    ctx.rotate((mask.angle * Math.PI) / 180);
    ctx.rect(-w, -h * (mask.size - 0.5), w * 2, h * 2);
    ctx.restore();
  } else if (mask.shape === 'mirror') {
    const stripW = w * mask.size * 0.5;
    ctx.rect(-stripW, -h, stripW * 2, h * 2);
  }
  ctx.clip();
}

export class WebGLCompositor {
  private glCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;
  private stageCanvas: HTMLCanvasElement;
  private stageCtx: CanvasRenderingContext2D;
  private layerCanvas: HTMLCanvasElement;
  private layerCtx: CanvasRenderingContext2D;

  private imageCache = new Map<string, HTMLImageElement>();
  private videoCache = new Map<string, HTMLVideoElement>();
  private loadingPromises = new Map<string, Promise<void>>();

  constructor(canvas: HTMLCanvasElement) {
    this.glCanvas = canvas;
    this.stageCanvas = document.createElement('canvas');
    const sCtx = this.stageCanvas.getContext('2d', { willReadFrequently: false });
    if (!sCtx) throw new Error('2D context unavailable');
    this.stageCtx = sCtx;

    this.layerCanvas = document.createElement('canvas');
    const lCtx = this.layerCanvas.getContext('2d');
    if (!lCtx) throw new Error('Layer 2D context unavailable');
    this.layerCtx = lCtx;

    this.initWebGL();
  }

  private initWebGL() {
    const gl =
      this.glCanvas.getContext('webgl', { preserveDrawingBuffer: true, alpha: true }) ||
      (this.glCanvas.getContext('experimental-webgl', { preserveDrawingBuffer: true }) as WebGLRenderingContext | null);

    if (!gl) {
      this.gl = null;
      return;
    }
    this.gl = gl;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERT_SHADER);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SHADER);
    if (!vs || !fs) {
      this.gl = null;
      return;
    }

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      this.gl = null;
      return;
    }
    this.program = prog;
    gl.useProgram(prog);

    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0]),
      gl.STATIC_DRAW
    );
    const texLoc = gl.getAttribLocation(prog, 'a_texCoord');
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }

  private compileShader(
    gl: WebGLRenderingContext,
    type: number,
    src: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      return null;
    }
    return shader;
  }

  public preloadMedia(src: string, type: 'video' | 'image'): Promise<void> {
    if (!src) return Promise.resolve();
    if (type === 'image' && this.imageCache.has(src)) return Promise.resolve();
    if (type === 'video' && this.videoCache.has(src)) return Promise.resolve();
    if (this.loadingPromises.has(src)) return this.loadingPromises.get(src)!;

    const p = new Promise<void>((resolve) => {
      if (type === 'image') {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          this.imageCache.set(src, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = src;
      } else {
        const vid = document.createElement('video');
        vid.crossOrigin = 'anonymous';
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'auto';
        vid.onloadeddata = () => {
          this.videoCache.set(src, vid);
          resolve();
        };
        vid.onerror = () => resolve();
        vid.src = src;
      }
    });

    this.loadingPromises.set(src, p);
    return p;
  }

  public async preloadProjectMedia(project: VideoProject): Promise<void> {
    const tasks: Promise<void>[] = [];
    for (const clip of project.clips) {
      tasks.push(this.preloadMedia(clip.src, clip.type));
    }
    for (const stk of project.stickerLayers) {
      if (stk.kind === 'image') {
        tasks.push(this.preloadMedia(stk.value, 'image'));
      }
    }
    await Promise.all(tasks);
  }

  public async seekVideosForExport(project: VideoProject, time: number): Promise<void> {
    const seeks: Promise<void>[] = [];
    for (const clip of project.clips) {
      if (clip.type !== 'video') continue;
      if (time < clip.startTime || time > clip.startTime + clip.duration) continue;
      const vid = this.videoCache.get(clip.src);
      if (!vid || !vid.duration) continue;

      const localT = time - clip.startTime;
      const u = Math.min(1, Math.max(0, localT / Math.max(0.001, clip.duration)));
      const curveU = evaluateVelocityProgress(u, clip.velocityCurve);
      let targetSrcTime = clip.trimStart + curveU * clip.duration * clip.speed;
      if (clip.reverse) {
        targetSrcTime = Math.max(0, clip.sourceDuration - targetSrcTime);
      }
      targetSrcTime = Math.min(Math.max(0, targetSrcTime), Math.max(0, vid.duration - 0.04));

      if (Math.abs(vid.currentTime - targetSrcTime) > 0.025) {
        seeks.push(
          new Promise<void>((resolve) => {
            const onSeeked = () => {
              vid.removeEventListener('seeked', onSeeked);
              resolve();
            };
            vid.addEventListener('seeked', onSeeked, { once: true });
            vid.currentTime = targetSrcTime;
            setTimeout(resolve, 180);
          })
        );
      }
    }
    if (seeks.length > 0) await Promise.all(seeks);
  }

  public syncVideosLive(project: VideoProject, time: number, isPlaying: boolean) {
    for (const clip of project.clips) {
      if (clip.type !== 'video') continue;
      const vid = this.videoCache.get(clip.src);
      if (!vid) continue;
      const active = time >= clip.startTime && time <= clip.startTime + clip.duration;
      if (!active) {
        if (!vid.paused) vid.pause();
        continue;
      }

      const localT = time - clip.startTime;
      const u = Math.min(1, Math.max(0, localT / Math.max(0.001, clip.duration)));
      const curveU = evaluateVelocityProgress(u, clip.velocityCurve);
      let targetSrcTime = clip.trimStart + curveU * clip.duration * clip.speed;
      if (clip.reverse) {
        targetSrcTime = Math.max(0, clip.sourceDuration - targetSrcTime);
      }
      const clamped = Math.min(
        Math.max(0, targetSrcTime),
        Math.max(0, (vid.duration || clip.sourceDuration) - 0.05)
      );

      if (isPlaying && clip.velocityCurve === 'normal' && !clip.reverse) {
        vid.playbackRate = Math.min(4, Math.max(0.25, clip.speed));
        if (Math.abs(vid.currentTime - clamped) > 0.28) {
          vid.currentTime = clamped;
        }
        if (vid.paused) {
          vid.play().catch(() => {});
        }
      } else {
        if (!vid.paused) vid.pause();
        if (Math.abs(vid.currentTime - clamped) > 0.04) {
          vid.currentTime = clamped;
        }
      }
    }
  }

  private drawMediaClip(
    ctx: CanvasRenderingContext2D,
    clip: VideoClip,
    time: number,
    w: number,
    h: number,
    transitionOverride?: { offsetX: number; offsetY: number; scale: number; rot: number; alpha: number }
  ): number {
    const localTime = Math.max(0, time - clip.startTime);
    const { transform, velocity } = interpolateTransformAtTime(
      clip.transform,
      clip.keyframes,
      localTime
    );

    const media =
      clip.type === 'video'
        ? this.videoCache.get(clip.src)
        : this.imageCache.get(clip.src);

    if (!media) {
      // Trigger lazy preload
      this.preloadMedia(clip.src, clip.type);
      return 0;
    }

    const mw =
      media instanceof HTMLVideoElement ? media.videoWidth || 1280 : media.naturalWidth || 1280;
    const mh =
      media instanceof HTMLVideoElement ? media.videoHeight || 720 : media.naturalHeight || 720;

    // Cover-fit calculation
    const mediaAspect = mw / Math.max(1, mh);
    const canvasAspect = w / Math.max(1, h);
    let drawW = w;
    let drawH = h;
    if (mediaAspect > canvasAspect) {
      drawH = h;
      drawW = h * mediaAspect;
    } else {
      drawW = w;
      drawH = w / mediaAspect;
    }

    const tr = transitionOverride || { offsetX: 0, offsetY: 0, scale: 1, rot: 0, alpha: 1 };

    ctx.save();
    ctx.globalCompositeOperation = mapBlendMode(clip.blendMode);
    ctx.globalAlpha = Math.min(1, Math.max(0, transform.opacity * tr.alpha));

    ctx.translate(
      w / 2 + transform.x * (w / 2) + tr.offsetX * w,
      h / 2 + transform.y * (h / 2) + tr.offsetY * h
    );
    ctx.rotate(((transform.rotation + tr.rot) * Math.PI) / 180);
    ctx.scale(transform.scale * tr.scale, transform.scale * tr.scale);

    applyMaskClip(ctx, clip.mask, drawW, drawH);

    // Subtle Ken Burns gentle motion if no keyframes exist on images
    if (clip.type === 'image' && clip.keyframes.length === 0) {
      const kb = 1 + (localTime / Math.max(1, clip.duration)) * 0.04;
      ctx.scale(kb, kb);
    }

    ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    return clip.motionBlur > 0 ? (velocity * clip.motionBlur) / 100 : 0;
  }

  private drawTextLayer(
    ctx: CanvasRenderingContext2D,
    layer: TextLayer,
    time: number,
    w: number,
    h: number
  ) {
    const localTime = time - layer.startTime;
    if (localTime < 0 || localTime > layer.duration) return;

    const { transform } = interpolateTransformAtTime(
      layer.transform,
      layer.keyframes,
      localTime
    );

    let animScale = 1;
    let animAlpha = 1;
    let animY = 0;
    let animX = 0;
    let displayText = layer.text;

    const progress = Math.min(1, localTime / 0.65);
    switch (layer.animation) {
      case 'fade':
        animAlpha = progress;
        break;
      case 'slideUp':
        animY = (1 - Math.pow(progress, 0.4)) * 48;
        animAlpha = progress;
        break;
      case 'bounce': {
        const b = localTime < 0.6 ? Math.abs(Math.sin(localTime * 12)) * (1 - localTime / 0.6) * 0.35 + 1 : 1;
        animScale = b;
        break;
      }
      case 'typewriter': {
        const chars = Math.max(1, Math.ceil((localTime / Math.min(1.8, layer.duration * 0.7)) * layer.text.length));
        displayText = layer.text.slice(0, chars);
        break;
      }
      case 'glitch': {
        if (Math.sin(localTime * 37) > 0.75) {
          animX = (Math.cos(localTime * 80) * 8);
        }
        break;
      }
      case 'wave': {
        animY = Math.sin(localTime * 5) * 10;
        break;
      }
      case 'neon': {
        animAlpha = 0.85 + 0.15 * Math.sin(localTime * 8);
        break;
      }
      default:
        break;
    }

    ctx.save();
    ctx.globalCompositeOperation = mapBlendMode(layer.blendMode);
    ctx.globalAlpha = Math.min(1, Math.max(0, transform.opacity * animAlpha));

    ctx.translate(
      w / 2 + transform.x * (w / 2) + animX,
      h / 2 + transform.y * (h / 2) + animY
    );
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale * animScale, transform.scale * animScale);

    const scaledFontSize = Math.round((layer.fontSize / 1080) * Math.min(w, h) * 1.45);
    const weight = layer.bold ? '700' : '500';
    const style = layer.italic ? 'italic' : 'normal';
    ctx.font = `${style} ${weight} ${scaledFontSize}px "${layer.fontFamily}", sans-serif`;
    ctx.textAlign = layer.align;
    ctx.textBaseline = 'middle';

    const lines = displayText.split('\n');
    const lineHeight = scaledFontSize * 1.25;
    const totalH = lines.length * lineHeight;

    if (layer.bgColor && layer.bgColor !== 'transparent') {
      const maxWidth = Math.max(...lines.map((l) => ctx.measureText(l).width), 40);
      ctx.fillStyle = layer.bgColor;
      ctx.beginPath();
      ctx.roundRect(
        -maxWidth / 2 - 18,
        -totalH / 2 - 10,
        maxWidth + 36,
        totalH + 20,
        12
      );
      ctx.fill();
    }

    lines.forEach((line, idx) => {
      const ly = -totalH / 2 + lineHeight * (idx + 0.5);
      if (layer.shadowBlur > 0 || layer.animation === 'neon') {
        ctx.shadowColor = layer.animation === 'neon' ? layer.outlineColor || '#FF1744' : 'rgba(0,0,0,0.85)';
        ctx.shadowBlur = layer.animation === 'neon' ? Math.max(18, layer.shadowBlur) : layer.shadowBlur;
      }
      if (layer.outlineWidth > 0) {
        ctx.lineWidth = layer.outlineWidth * (w / 540);
        ctx.strokeStyle = layer.outlineColor;
        ctx.strokeText(line, 0, ly);
      }
      ctx.fillStyle = layer.color;
      ctx.fillText(line, 0, ly);

      if (layer.underline) {
        const metrics = ctx.measureText(line);
        const ux =
          layer.align === 'center'
            ? -metrics.width / 2
            : layer.align === 'right'
            ? -metrics.width
            : 0;
        ctx.fillRect(ux, ly + scaledFontSize * 0.45, metrics.width, Math.max(2, scaledFontSize * 0.06));
      }
    });

    ctx.restore();
  }

  private drawStickerLayer(
    ctx: CanvasRenderingContext2D,
    stk: StickerLayer,
    time: number,
    w: number,
    h: number
  ) {
    const localTime = time - stk.startTime;
    if (localTime < 0 || localTime > stk.duration) return;

    const { transform } = interpolateTransformAtTime(
      stk.transform,
      stk.keyframes,
      localTime
    );

    let extraScale = 1;
    let extraRot = 0;
    let extraY = 0;

    if (stk.animated) {
      if (stk.animationStyle === 'pulse') {
        extraScale = 1 + 0.14 * Math.sin(localTime * 6);
      } else if (stk.animationStyle === 'spin') {
        extraRot = localTime * 90;
      } else if (stk.animationStyle === 'float') {
        extraY = Math.sin(localTime * 4) * (h * 0.02);
      } else if (stk.animationStyle === 'bounce') {
        extraY = -Math.abs(Math.sin(localTime * 5)) * (h * 0.035);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = mapBlendMode(stk.blendMode);
    ctx.globalAlpha = transform.opacity;
    ctx.translate(w / 2 + transform.x * (w / 2), h / 2 + transform.y * (h / 2) + extraY);
    ctx.rotate(((transform.rotation + extraRot) * Math.PI) / 180);
    ctx.scale(transform.scale * extraScale, transform.scale * extraScale);

    const baseSize = Math.min(w, h) * 0.22;

    if (stk.kind === 'emoji') {
      ctx.font = `${Math.round(baseSize)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stk.value, 0, 0);
    } else if (stk.kind === 'shape' && stk.shapeType) {
      drawVectorShape(ctx, stk.shapeType, baseSize, stk.color, stk.strokeColor);
    } else if (stk.kind === 'image') {
      const img = this.imageCache.get(stk.value);
      if (img) {
        const aspect = (img.naturalWidth || 1) / Math.max(1, img.naturalHeight || 1);
        const sw = baseSize * 1.4;
        const sh = sw / aspect;
        ctx.drawImage(img, -sw / 2, -sh / 2, sw, sh);
      } else {
        this.preloadMedia(stk.value, 'image');
      }
    }

    ctx.restore();
  }

  public renderFrame(
    project: VideoProject,
    time: number,
    width: number,
    height: number
  ) {
    if (this.stageCanvas.width !== width || this.stageCanvas.height !== height) {
      this.stageCanvas.width = width;
      this.stageCanvas.height = height;
      this.layerCanvas.width = width;
      this.layerCanvas.height = height;
    }
    if (this.glCanvas.width !== width || this.glCanvas.height !== height) {
      this.glCanvas.width = width;
      this.glCanvas.height = height;
    }

    const ctx = this.stageCtx;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#07070B';
    ctx.fillRect(0, 0, width, height);

    const mainClips = project.clips
      .filter((c) => c.track === 'main')
      .sort((a, b) => a.startTime - b.startTime);

    const overlayClips = project.clips
      .filter((c) => c.track === 'overlay')
      .sort((a, b) => a.startTime - b.startTime);

    let activeFilter: FilterConfig | null = null;
    let activeChroma: ChromaKeyConfig | null = null;
    let motionBlurSum = 0;
    let flashWhite = 0;

    // Find active main clips + handle transitions
    const activeMainIndex = mainClips.findIndex(
      (c) => time >= c.startTime && time <= c.startTime + c.duration
    );

    if (activeMainIndex !== -1) {
      const current = mainClips[activeMainIndex];
      activeFilter = current.filter;
      activeChroma = current.chromaKey;

      const localT = time - current.startTime;
      const tr = current.transitionIn;
      const hasTransition =
        tr && tr.type !== 'none' && localT < tr.duration && activeMainIndex > 0;

      if (hasTransition) {
        const prev = mainClips[activeMainIndex - 1];
        const p = Math.min(1, Math.max(0, localT / Math.max(0.01, tr.duration)));

        // Draw previous clip exiting
        this.drawMediaClip(ctx, prev, prev.startTime + prev.duration - 0.02, width, height, {
          offsetX: tr.type === 'slideLeft' ? -p : tr.type === 'slideRight' ? p : 0,
          offsetY: tr.type === 'slideUp' ? -p : 0,
          scale: tr.type === 'zoomOut' ? 1 - p * 0.35 : 1,
          rot: tr.type === 'spin' ? p * 90 : 0,
          alpha: tr.type === 'fade' || tr.type === 'glitchWipe' ? 1 - p : 1,
        });

        // Draw incoming clip entering
        if (tr.type === 'flashWhite') {
          flashWhite = Math.sin(p * Math.PI);
        }
        motionBlurSum += this.drawMediaClip(ctx, current, time, width, height, {
          offsetX:
            tr.type === 'slideLeft'
              ? 1 - p
              : tr.type === 'slideRight'
              ? -(1 - p)
              : tr.type === 'glitchWipe'
              ? Math.sin(p * 30) * (1 - p) * 0.08
              : 0,
          offsetY: tr.type === 'slideUp' ? 1 - p : 0,
          scale: tr.type === 'zoomIn' ? 1.4 - p * 0.4 : tr.type === 'zoomOut' ? 0.65 + p * 0.35 : 1,
          rot: tr.type === 'spin' ? -(1 - p) * 90 : 0,
          alpha: tr.type === 'fade' ? p : 1,
        });
      } else {
        motionBlurSum += this.drawMediaClip(ctx, current, time, width, height);
      }
    }

    // Draw overlay / PIP clips
    for (const ov of overlayClips) {
      if (time >= ov.startTime && time <= ov.startTime + ov.duration) {
        motionBlurSum += this.drawMediaClip(ctx, ov, time, width, height);
      }
    }

    // Draw Stickers & Alight Motion Vector Shapes
    for (const stk of project.stickerLayers) {
      this.drawStickerLayer(ctx, stk, time, width, height);
    }

    // Draw Text Layers
    for (const txt of project.textLayers) {
      this.drawTextLayer(ctx, txt, time, width, height);
    }

    // Collect active Effect layers
    const fxMap: Record<string, number> = {
      glow: 0,
      shake: 0,
      flash: 0,
      rgbSplit: 0,
      blur: 0,
      neon: 0,
      dreamy: 0,
      distortion: 0,
      vhs: 0,
    };

    for (const fx of project.effectLayers) {
      if (fx.applyToAll || (time >= fx.startTime && time <= fx.startTime + fx.duration)) {
        fxMap[fx.effectType] = Math.max(fxMap[fx.effectType] || 0, fx.intensity / 100);
      }
    }

    // Push composite stage to WebGL GPU Shader Pipeline
    if (this.gl && this.program && this.texture) {
      const gl = this.gl;
      gl.viewport(0, 0, width, height);
      gl.useProgram(this.program);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        this.stageCanvas
      );

      const u = (name: string) => gl.getUniformLocation(this.program!, name);
      gl.uniform2f(u('u_resolution'), width, height);
      gl.uniform1f(u('u_time'), time);

      const f = activeFilter;
      gl.uniform1f(u('u_brightness'), f ? f.brightness / 100 : 0);
      gl.uniform1f(u('u_contrast'), f ? f.contrast / 100 : 0);
      gl.uniform1f(u('u_saturation'), f ? f.saturation / 100 : 0);
      gl.uniform1f(u('u_temperature'), f ? f.temperature / 100 : 0);
      gl.uniform1f(u('u_vignette'), f ? f.vignette / 100 : 0);
      gl.uniform1i(u('u_filterPreset'), f ? mapFilterPresetIndex(f.preset) : 0);

      gl.uniform1f(u('u_glow'), fxMap.glow);
      gl.uniform1f(u('u_shake'), fxMap.shake);
      gl.uniform1f(u('u_flash'), fxMap.flash);
      gl.uniform1f(u('u_rgbSplit'), fxMap.rgbSplit);
      gl.uniform1f(u('u_blur'), fxMap.blur);
      gl.uniform1f(u('u_neon'), fxMap.neon);
      gl.uniform1f(u('u_dreamy'), fxMap.dreamy);
      gl.uniform1f(u('u_distortion'), fxMap.distortion);
      gl.uniform1f(u('u_vhs'), fxMap.vhs);
      gl.uniform1f(u('u_motionBlur'), Math.min(1, motionBlurSum));
      gl.uniform1f(u('u_flashWhite'), flashWhite);

      if (activeChroma && activeChroma.enabled) {
        const [cr, cg, cb] = hexToRgbNorm(activeChroma.color);
        gl.uniform1f(u('u_chromaEnabled'), 1);
        gl.uniform3f(u('u_chromaColor'), cr, cg, cb);
        gl.uniform1f(u('u_chromaTolerance'), activeChroma.tolerance / 100);
      } else {
        gl.uniform1f(u('u_chromaEnabled'), 0);
      }

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    } else {
      // Fallback 2D copy if WebGL disabled
      const ctx2d = this.glCanvas.getContext('2d');
      if (ctx2d) {
        ctx2d.clearRect(0, 0, width, height);
        ctx2d.drawImage(this.stageCanvas, 0, 0);
      }
    }
  }
}
