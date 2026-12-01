import {
  BlendMode,
  ChromaKeyConfig,
  DrawingLayer,
  EffectType,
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

// Unified GPU Fragment Shader supporting After Effects, Alight Motion, CapCut, Magic Bullet Looks & Nodevideo FX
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

  // Core Shader FX
  uniform float u_glow;
  uniform float u_deepGlow;
  uniform float u_shake;
  uniform float u_flash;
  uniform float u_rgbSplit;
  uniform float u_blur;
  uniform float u_dirBlur;
  uniform float u_radialBlur;
  uniform float u_neon;
  uniform float u_dreamy;
  uniform float u_distortion;
  uniform float u_swirl;
  uniform float u_pinch;
  uniform float u_pixelate;
  uniform float u_vhs;
  uniform float u_crt;
  uniform float u_tiles;
  uniform float u_kaleidoscope;
  uniform float u_oscillate;
  uniform float u_pulseZoom;
  uniform float u_tilt3d;
  uniform float u_mojo;
  uniform float u_tealOrange;
  uniform float u_halftone;
  uniform float u_posterize;
  uniform float u_invert;
  uniform float u_hueShift;
  uniform float u_duotone;
  uniform float u_vignetteFx;
  uniform float u_lightLeak;
  uniform float u_filmGrain;
  uniform float u_starfield;
  uniform float u_edgeSketch;
  uniform float u_wiggle;
  uniform float u_echoTrail;
  uniform float u_lumaFade;
  uniform float u_glitchSlice;

  uniform float u_fxFreq;
  uniform float u_fxAngle;
  uniform float u_motionBlur;

  // Chroma key
  uniform float u_chromaEnabled;
  uniform vec3 u_chromaColor;
  uniform float u_chromaTolerance;
  uniform float u_flashWhite;

  float rand(vec2 co) {
    return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec3 adjustSaturation(vec3 color, float sat) {
    float luma = dot(color, vec3(0.299, 0.587, 0.114));
    return mix(vec3(luma), color, 1.0 + sat);
  }

  vec3 rotateHue(vec3 col, float angleRad) {
    const vec3 k = vec3(0.57735, 0.57735, 0.57735);
    float cosAngle = cos(angleRad);
    return col * cosAngle + cross(k, col) * sin(angleRad) + k * dot(k, col) * (1.0 - cosAngle);
  }

  vec2 mirrorTile(vec2 uv) {
    vec2 t = abs(mod(uv, 2.0) - 1.0);
    return 1.0 - abs(t * 2.0 - 1.0) * 0.0 + abs(mod(uv, 2.0) - 1.0);
  }

  void main() {
    vec2 uv = v_texCoord;
    float freq = max(0.3, u_fxFreq * 2.0);
    float angRad = radians(u_fxAngle);

    // Beat / Pulse Zoom
    if (u_pulseZoom > 0.001) {
      float z = 1.0 - abs(sin(u_time * 4.2 * freq)) * 0.18 * u_pulseZoom;
      uv = (uv - 0.5) * z + 0.5;
    }

    // 3D Perspective Tilt
    if (u_tilt3d > 0.001) {
      float tilt = sin(u_time * 2.0 * freq) * 0.28 * u_tilt3d;
      vec2 p = uv - 0.5;
      float denom = max(0.35, 1.0 + p.y * tilt);
      uv = vec2(p.x / denom, p.y / denom) + 0.5;
    }

    // Oscillate & Wiggle
    if (u_oscillate > 0.001) {
      float off = sin(u_time * 3.5 * freq) * 0.045 * u_oscillate;
      uv += vec2(cos(angRad), sin(angRad)) * off;
    }
    if (u_wiggle > 0.001) {
      uv.x += (sin(u_time * 7.3 * freq) + cos(u_time * 13.1)) * 0.018 * u_wiggle;
      uv.y += (cos(u_time * 6.7 * freq) + sin(u_time * 11.4)) * 0.018 * u_wiggle;
    }

    // Auto Shake
    if (u_shake > 0.001) {
      float sx = sin(u_time * 42.0 * freq) * 0.022 * u_shake;
      float sy = cos(u_time * 49.0 * freq) * 0.022 * u_shake;
      uv += vec2(sx, sy);
    }

    // Kaleidoscope
    if (u_kaleidoscope > 0.001) {
      vec2 p = uv - 0.5;
      float r = length(p);
      float a = atan(p.y, p.x) + u_time * 0.4 * u_kaleidoscope;
      float segs = floor(4.0 + u_kaleidoscope * 8.0);
      float slice = 6.283185 / segs;
      a = mod(a, slice);
      a = abs(a - slice * 0.5);
      uv = vec2(cos(a), sin(a)) * r + 0.5;
    }

    // Mirror Tiles
    if (u_tiles > 0.001) {
      float tileScale = 1.0 + u_tiles * 2.0;
      vec2 scaled = (uv - 0.5) * tileScale + 0.5;
      vec2 m = mod(scaled, 2.0);
      uv = vec2(m.x > 1.0 ? 2.0 - m.x : m.x, m.y > 1.0 ? 2.0 - m.y : m.y);
    }

    // Wave Warp / Distortion
    if (u_distortion > 0.001) {
      uv.x += sin(uv.y * 18.0 * freq + u_time * 6.0) * 0.028 * u_distortion;
      uv.y += cos(uv.x * 16.0 * freq + u_time * 5.0) * 0.02 * u_distortion;
    }

    // Swirl Vortex
    if (u_swirl > 0.001) {
      vec2 p = uv - 0.5;
      float dist = length(p);
      float rad = 0.5;
      if (dist < rad) {
        float pct = (rad - dist) / rad;
        float theta = pct * pct * 4.5 * u_swirl;
        float s = sin(theta);
        float c = cos(theta);
        p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
      }
      uv = p + 0.5;
    }

    // Pinch / Bulge
    if (u_pinch > 0.001) {
      vec2 p = uv - 0.5;
      float r = length(p);
      float power = 1.0 - u_pinch * 0.55;
      if (r < 0.5) {
        p *= pow(r * 2.0, power) / max(0.001, r * 2.0);
      }
      uv = p + 0.5;
    }

    // Glitch Slice & VHS jitter
    if (u_glitchSlice > 0.001) {
      float band = floor(uv.y * 28.0);
      float n = rand(vec2(band, floor(u_time * 16.0 * freq)));
      if (n > 0.72) {
        uv.x += (n - 0.86) * 0.28 * u_glitchSlice;
      }
    }
    if (u_vhs > 0.001) {
      float lineNoise = rand(vec2(floor(uv.y * 180.0), floor(u_time * 24.0)));
      if (lineNoise > 0.91) {
        uv.x += (lineNoise - 0.91) * 0.18 * u_vhs;
      }
    }

    // Pixelate / Mosaic
    if (u_pixelate > 0.001) {
      float cells = max(12.0, 140.0 * (1.0 - u_pixelate * 0.88));
      uv = floor(uv * cells) / cells;
    }

    vec2 clampedUv = clamp(uv, 0.001, 0.999);
    vec4 baseSample = texture2D(u_texture, clampedUv);
    vec3 col = baseSample.rgb;

    // RGB Split
    float chromaOffset = u_rgbSplit * 0.02 + u_vhs * 0.007 + u_glitchSlice * 0.012;
    if (chromaOffset > 0.0005) {
      float r = texture2D(u_texture, clamp(clampedUv + vec2(chromaOffset, 0.0), 0.001, 0.999)).r;
      float b = texture2D(u_texture, clamp(clampedUv - vec2(chromaOffset, 0.0), 0.001, 0.999)).b;
      col = vec3(r, col.g, b);
    }

    // Radial Zoom Blur
    if (u_radialBlur > 0.001) {
      vec3 rAcc = vec3(0.0);
      vec2 dir = clampedUv - 0.5;
      for (int i = 0; i < 6; i++) {
        float scale = 1.0 - float(i) * 0.025 * u_radialBlur;
        rAcc += texture2D(u_texture, clamp(dir * scale + 0.5, 0.001, 0.999)).rgb;
      }
      col = mix(col, rAcc / 6.0, 0.85);
    }

    // Directional Motion Blur
    if (u_dirBlur > 0.001) {
      vec3 dAcc = vec3(0.0);
      vec2 dirVec = vec2(cos(angRad), sin(angRad)) * 0.028 * u_dirBlur;
      for (int i = -2; i <= 2; i++) {
        dAcc += texture2D(u_texture, clamp(clampedUv + dirVec * float(i) * 0.5, 0.001, 0.999)).rgb;
      }
      col = mix(col, dAcc / 5.0, 0.85);
    }

    // Gaussian Blur / Glow / Deep Glow / Dreamy / Echo Trail
    float blurAmount = max(u_blur * 0.015, u_motionBlur * 0.01);
    float glowAmt = max(u_glow, u_deepGlow * 1.35);
    if (blurAmount > 0.0005 || glowAmt > 0.001 || u_dreamy > 0.001 || u_echoTrail > 0.001) {
      vec3 acc = vec3(0.0);
      float rad = max(blurAmount, max(glowAmt * 0.012, max(u_dreamy * 0.012, u_echoTrail * 0.02)));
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
      if (glowAmt > 0.001) {
        vec3 bright = max(acc - 0.30, 0.0) * 2.1;
        col += bright * glowAmt;
      }
      if (u_dreamy > 0.001) {
        col = mix(col, max(col, acc * 1.15), u_dreamy * 0.72);
      }
      if (u_echoTrail > 0.001) {
        col = mix(col, max(col, acc), u_echoTrail * 0.65);
      }
    }

    // Neon Edge Saber & Anime Line Sketch
    if (u_neon > 0.001 || u_edgeSketch > 0.001) {
      vec2 px = 2.0 / max(u_resolution, vec2(1.0));
      vec3 dx = texture2D(u_texture, clamp(clampedUv + vec2(px.x, 0.0), 0.001, 0.999)).rgb
              - texture2D(u_texture, clamp(clampedUv - vec2(px.x, 0.0), 0.001, 0.999)).rgb;
      vec3 dy = texture2D(u_texture, clamp(clampedUv + vec2(0.0, px.y), 0.001, 0.999)).rgb
              - texture2D(u_texture, clamp(clampedUv - vec2(0.0, px.y), 0.001, 0.999)).rgb;
      float edge = length(dx) + length(dy);
      if (u_neon > 0.001) {
        vec3 neonTint = mix(vec3(0.0, 0.9, 0.55), vec3(0.55, 0.35, 1.0), uv.x);
        col += neonTint * edge * 2.4 * u_neon;
      }
      if (u_edgeSketch > 0.001) {
        float ink = clamp(1.0 - edge * 3.0, 0.0, 1.0);
        col = mix(col, vec3(ink), u_edgeSketch);
      }
    }

    // Magic Bullet Mojo & Teal/Orange
    if (u_mojo > 0.001) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 mojo = mix(vec3(0.05, 0.22, 0.32), vec3(1.12, 0.92, 0.72), smoothstep(0.15, 0.85, lum));
      col = mix(col, col * mojo * 1.15, u_mojo * 0.75);
    }
    if (u_tealOrange > 0.001) {
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadows = vec3(0.0, 0.45, 0.55);
      vec3 highs = vec3(1.15, 0.68, 0.28);
      vec3 graded = mix(shadows, highs, lum);
      col = mix(col, mix(col, graded, 0.45), u_tealOrange);
    }

    // Hue Shift / Duotone / Invert / Posterize / Halftone
    if (u_hueShift > 0.001) {
      col = rotateHue(col, angRad + u_hueShift * 3.14159);
    }
    if (u_duotone > 0.001) {
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 duo = mix(vec3(0.06, 0.07, 0.16), vec3(0.0, 0.9, 0.46), g);
      col = mix(col, duo, u_duotone);
    }
    if (u_posterize > 0.001) {
      float levels = max(2.0, 10.0 - u_posterize * 7.0);
      col = floor(col * levels) / levels;
    }
    if (u_halftone > 0.001) {
      float grid = 90.0;
      vec2 cell = fract(uv * grid) - 0.5;
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      float dotMask = step(length(cell), g * 0.55);
      col = mix(col, col * (0.35 + 0.85 * dotMask), u_halftone);
    }
    if (u_invert > 0.001) {
      col = mix(col, 1.0 - col, u_invert);
    }

    // CRT / VHS / Film Grain
    if (u_vhs > 0.001 || u_crt > 0.001) {
      float sAmt = max(u_vhs, u_crt);
      float scan = sin(uv.y * u_resolution.y * 1.1) * 0.1 * sAmt;
      col -= scan;
    }
    if (u_filmGrain > 0.001 || u_vhs > 0.001) {
      float gAmt = max(u_filmGrain, u_vhs);
      float grain = (rand(uv + fract(u_time)) - 0.5) * 0.18 * gAmt;
      col += grain;
    }

    // Light Leak & Sparkle Bokeh
    if (u_lightLeak > 0.001) {
      float flare = exp(-distance(uv, vec2(0.15 + sin(u_time) * 0.12, 0.2)) * 2.6);
      col += vec3(1.0, 0.42, 0.15) * flare * 0.85 * u_lightLeak;
    }
    if (u_starfield > 0.001) {
      vec2 st = floor(uv * 36.0);
      float seed = rand(st);
      if (seed > 0.94) {
        float twinkle = 0.5 + 0.5 * sin(u_time * 6.0 + seed * 30.0);
        float d = distance(fract(uv * 36.0), vec2(0.5));
        col += vec3(0.95, 0.98, 1.0) * smoothstep(0.45, 0.05, d) * twinkle * u_starfield * 1.3;
      }
    }

    // Filter Presets
    if (u_filterPreset == 1) {
      col = mix(col, vec3(col.r * 1.06, col.g * 1.01, col.b * 0.92), 0.7);
      col = (col - 0.5) * 1.12 + 0.5;
    } else if (u_filterPreset == 2) {
      col.r *= 1.14; col.b *= 0.86;
    } else if (u_filterPreset == 3) {
      col.r *= 0.86; col.b *= 1.18;
    } else if (u_filterPreset == 4) {
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      col = vec3(g);
    } else if (u_filterPreset == 5) {
      col = vec3(
        dot(col, vec3(0.393, 0.769, 0.189)),
        dot(col, vec3(0.349, 0.686, 0.168)),
        dot(col, vec3(0.272, 0.534, 0.131))
      );
    } else if (u_filterPreset == 6) {
      col = (col - 0.5) * 1.08 + 0.52; col.g *= 1.03; col.b *= 0.95;
    } else if (u_filterPreset == 7) {
      col.r *= 1.15; col.g *= 0.92; col.b *= 1.25;
    } else if (u_filterPreset == 8) {
      col.r *= 1.18; col.g *= 1.06; col.b *= 0.78;
    }

    // Basic grading
    col += u_brightness;
    col = (col - 0.5) * (1.0 + u_contrast) + 0.5;
    col = adjustSaturation(col, u_saturation);
    col.r += u_temperature * 0.25;
    col.b -= u_temperature * 0.25;

    // Opacity Flicker & Flash Strobe
    if (u_lumaFade > 0.001) {
      col *= (1.0 - (0.5 + 0.5 * sin(u_time * 14.0 * freq)) * 0.65 * u_lumaFade);
    }
    if (u_flash > 0.001) {
      float pulse = pow(max(0.0, sin(u_time * 18.0 * freq)), 6.0);
      col += pulse * 0.85 * u_flash;
    }
    col = mix(col, vec3(1.0), clamp(u_flashWhite, 0.0, 1.0));

    // Vignette
    float vigAmt = max(u_vignette, u_vignetteFx);
    if (vigAmt > 0.001) {
      float dist = distance(uv, vec2(0.5));
      float vig = smoothstep(0.88, 0.22, dist * (1.0 + vigAmt * 0.75));
      col *= mix(1.0, vig, vigAmt);
    }

    // Chroma key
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
  strokeColor: string,
  borderWidth = 0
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
  if (strokeColor && strokeColor !== 'transparent' && borderWidth > 0) {
    ctx.lineWidth = Math.max(2, borderWidth * (size / 140));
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
    ctx.arc(0, 0, minDim * 0.5 * mask.size, 0, Math.PI * 2);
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

  private imageCache = new Map<string, HTMLImageElement>();
  private videoCache = new Map<string, HTMLVideoElement>();
  private loadingPromises = new Map<string, Promise<void>>();

  constructor(canvas: HTMLCanvasElement) {
    this.glCanvas = canvas;
    this.stageCanvas = document.createElement('canvas');
    const sCtx = this.stageCanvas.getContext('2d', { willReadFrequently: false });
    if (!sCtx) throw new Error('2D context unavailable');
    this.stageCtx = sCtx;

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

  public hasActiveVideos(project: VideoProject): boolean {
    return project.clips.some((c) => c.type === 'video' && c.visible !== false);
  }

  public async seekVideosForExport(project: VideoProject, time: number): Promise<void> {
    const seeks: Promise<void>[] = [];
    for (const clip of project.clips) {
      if (clip.type !== 'video' || clip.visible === false) continue;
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

      if (Math.abs(vid.currentTime - targetSrcTime) > 0.03) {
        seeks.push(
          new Promise<void>((resolve) => {
            const onSeeked = () => {
              vid.removeEventListener('seeked', onSeeked);
              resolve();
            };
            vid.addEventListener('seeked', onSeeked, { once: true });
            vid.currentTime = targetSrcTime;
            setTimeout(resolve, 120);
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
      const active =
        clip.visible !== false &&
        time >= clip.startTime &&
        time <= clip.startTime + clip.duration;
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
    if (clip.visible === false) return 0;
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
      this.preloadMedia(clip.src, clip.type);
      return 0;
    }

    const mw =
      media instanceof HTMLVideoElement ? media.videoWidth || 1280 : media.naturalWidth || 1280;
    const mh =
      media instanceof HTMLVideoElement ? media.videoHeight || 720 : media.naturalHeight || 720;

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

    if (clip.type === 'image' && clip.keyframes.length === 0) {
      const kb = 1 + (localTime / Math.max(1, clip.duration)) * 0.04;
      ctx.scale(kb, kb);
    }

    if (clip.borderShadow && clip.borderShadow.shadowBlur > 0) {
      ctx.shadowColor = clip.borderShadow.shadowColor;
      ctx.shadowBlur = clip.borderShadow.shadowBlur;
    }

    ctx.drawImage(media, -drawW / 2, -drawH / 2, drawW, drawH);

    if (clip.borderShadow && clip.borderShadow.borderWidth > 0) {
      ctx.shadowBlur = 0;
      ctx.strokeStyle = clip.borderShadow.borderColor;
      ctx.lineWidth = clip.borderShadow.borderWidth * (w / 480);
      ctx.strokeRect(-drawW / 2, -drawH / 2, drawW, drawH);
    }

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
    if (layer.visible === false) return;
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
          animX = Math.cos(localTime * 80) * 8;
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
      ctx.roundRect(-maxWidth / 2 - 18, -totalH / 2 - 10, maxWidth + 36, totalH + 20, 12);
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
    if (stk.visible === false) return;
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

    if (stk.shadowBlur && stk.shadowBlur > 0) {
      ctx.shadowColor = stk.shadowColor || '#000000';
      ctx.shadowBlur = stk.shadowBlur;
    }

    const baseSize = Math.min(w, h) * 0.28;

    if (stk.kind === 'emoji') {
      ctx.font = `${Math.round(baseSize)}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stk.value, 0, 0);
    } else if (stk.kind === 'shape' && stk.shapeType) {
      drawVectorShape(
        ctx,
        stk.shapeType,
        baseSize,
        stk.color,
        stk.strokeColor,
        stk.borderWidth ?? 0
      );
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

  private drawDrawingLayer(
    ctx: CanvasRenderingContext2D,
    layer: DrawingLayer,
    time: number,
    w: number,
    h: number
  ) {
    if (layer.visible === false) return;
    const localTime = time - layer.startTime;
    if (localTime < 0 || localTime > layer.duration) return;

    const { transform } = interpolateTransformAtTime(
      layer.transform,
      layer.keyframes,
      localTime
    );

    ctx.save();
    ctx.globalCompositeOperation = mapBlendMode(layer.blendMode);
    ctx.globalAlpha = transform.opacity;
    ctx.translate(w / 2 + transform.x * (w / 2), h / 2 + transform.y * (h / 2));
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale, transform.scale);

    for (const stroke of layer.strokes) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width * (Math.min(w, h) / 400);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      stroke.points.forEach((pt, idx) => {
        const px = pt.x * (w / 2);
        const py = pt.y * (h / 2);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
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
    }
    if (this.glCanvas.width !== width || this.glCanvas.height !== height) {
      this.glCanvas.width = width;
      this.glCanvas.height = height;
    }

    const ctx = this.stageCtx;
    ctx.clearRect(0, 0, width, height);
    const bg = project.backgroundColor || '#000000';
    if (bg !== 'transparent') {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);
    }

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

    const activeMainIndex = mainClips.findIndex(
      (c) => c.visible !== false && time >= c.startTime && time <= c.startTime + c.duration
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

        this.drawMediaClip(ctx, prev, prev.startTime + prev.duration - 0.02, width, height, {
          offsetX: tr.type === 'slideLeft' ? -p : tr.type === 'slideRight' ? p : 0,
          offsetY: tr.type === 'slideUp' ? -p : 0,
          scale: tr.type === 'zoomOut' ? 1 - p * 0.35 : 1,
          rot: tr.type === 'spin' ? p * 90 : 0,
          alpha: tr.type === 'fade' || tr.type === 'glitchWipe' ? 1 - p : 1,
        });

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

    for (const ov of overlayClips) {
      if (time >= ov.startTime && time <= ov.startTime + ov.duration) {
        motionBlurSum += this.drawMediaClip(ctx, ov, time, width, height);
      }
    }

    for (const stk of project.stickerLayers) {
      this.drawStickerLayer(ctx, stk, time, width, height);
    }

    for (const drw of project.drawingLayers || []) {
      this.drawDrawingLayer(ctx, drw, time, width, height);
    }

    for (const txt of project.textLayers) {
      this.drawTextLayer(ctx, txt, time, width, height);
    }

    // Collect all active Effect layers into shader uniform map
    const fxVal: Record<EffectType, number> = {
      glow: 0,
      deepGlow: 0,
      shake: 0,
      flash: 0,
      rgbSplit: 0,
      blur: 0,
      directionalBlur: 0,
      radialBlur: 0,
      neon: 0,
      dreamy: 0,
      distortion: 0,
      waveWarp: 0,
      swirl: 0,
      pinchBulge: 0,
      pixelate: 0,
      vhs: 0,
      crtScanlines: 0,
      tiles: 0,
      kaleidoscope: 0,
      oscillate: 0,
      pulseZoom: 0,
      tilt3d: 0,
      mojoLook: 0,
      tealOrange: 0,
      halftone: 0,
      posterize: 0,
      invertColor: 0,
      hueShift: 0,
      duotone: 0,
      vignetteFx: 0,
      lightLeak: 0,
      filmGrain: 0,
      starfield: 0,
      edgeSketch: 0,
      wiggleExpr: 0,
      echoTrail: 0,
      lumaFade: 0,
      glitchSlice: 0,
    };

    let freqAvg = 0.5;
    let angleLast = 0;

    for (const fx of project.effectLayers) {
      if (fx.visible === false) continue;
      if (fx.applyToAll || (time >= fx.startTime && time <= fx.startTime + fx.duration)) {
        fxVal[fx.effectType] = Math.max(fxVal[fx.effectType] || 0, fx.intensity / 100);
        if (fx.frequency !== undefined) freqAvg = fx.frequency / 100;
        if (fx.angle !== undefined) angleLast = fx.angle;
      }
    }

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

      gl.uniform1f(u('u_glow'), fxVal.glow);
      gl.uniform1f(u('u_deepGlow'), fxVal.deepGlow);
      gl.uniform1f(u('u_shake'), fxVal.shake);
      gl.uniform1f(u('u_flash'), fxVal.flash);
      gl.uniform1f(u('u_rgbSplit'), fxVal.rgbSplit);
      gl.uniform1f(u('u_blur'), fxVal.blur);
      gl.uniform1f(u('u_dirBlur'), fxVal.directionalBlur);
      gl.uniform1f(u('u_radialBlur'), fxVal.radialBlur);
      gl.uniform1f(u('u_neon'), fxVal.neon);
      gl.uniform1f(u('u_dreamy'), fxVal.dreamy);
      gl.uniform1f(u('u_distortion'), Math.max(fxVal.distortion, fxVal.waveWarp));
      gl.uniform1f(u('u_swirl'), fxVal.swirl);
      gl.uniform1f(u('u_pinch'), fxVal.pinchBulge);
      gl.uniform1f(u('u_pixelate'), fxVal.pixelate);
      gl.uniform1f(u('u_vhs'), fxVal.vhs);
      gl.uniform1f(u('u_crt'), fxVal.crtScanlines);
      gl.uniform1f(u('u_tiles'), fxVal.tiles);
      gl.uniform1f(u('u_kaleidoscope'), fxVal.kaleidoscope);
      gl.uniform1f(u('u_oscillate'), fxVal.oscillate);
      gl.uniform1f(u('u_pulseZoom'), fxVal.pulseZoom);
      gl.uniform1f(u('u_tilt3d'), fxVal.tilt3d);
      gl.uniform1f(u('u_mojo'), fxVal.mojoLook);
      gl.uniform1f(u('u_tealOrange'), fxVal.tealOrange);
      gl.uniform1f(u('u_halftone'), fxVal.halftone);
      gl.uniform1f(u('u_posterize'), fxVal.posterize);
      gl.uniform1f(u('u_invert'), fxVal.invertColor);
      gl.uniform1f(u('u_hueShift'), fxVal.hueShift);
      gl.uniform1f(u('u_duotone'), fxVal.duotone);
      gl.uniform1f(u('u_vignetteFx'), fxVal.vignetteFx);
      gl.uniform1f(u('u_lightLeak'), fxVal.lightLeak);
      gl.uniform1f(u('u_filmGrain'), fxVal.filmGrain);
      gl.uniform1f(u('u_starfield'), fxVal.starfield);
      gl.uniform1f(u('u_edgeSketch'), fxVal.edgeSketch);
      gl.uniform1f(u('u_wiggle'), fxVal.wiggleExpr);
      gl.uniform1f(u('u_echoTrail'), fxVal.echoTrail);
      gl.uniform1f(u('u_lumaFade'), fxVal.lumaFade);
      gl.uniform1f(u('u_glitchSlice'), fxVal.glitchSlice);

      gl.uniform1f(u('u_fxFreq'), freqAvg);
      gl.uniform1f(u('u_fxAngle'), angleLast);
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
      const ctx2d = this.glCanvas.getContext('2d');
      if (ctx2d) {
        ctx2d.clearRect(0, 0, width, height);
        ctx2d.drawImage(this.stageCanvas, 0, 0);
      }
    }
  }
}
