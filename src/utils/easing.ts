import {
  BezierEasing,
  EasingPreset,
  Keyframe,
  TransformState,
  VelocityCurveType,
} from '../types/editor';

export const EASING_PRESETS: Record<
  Exclude<EasingPreset, 'custom'>,
  { label: string; p1x: number; p1y: number; p2x: number; p2y: number }
> = {
  linear: { label: 'Linear', p1x: 0, p1y: 0, p2x: 1, p2y: 1 },
  easeIn: { label: 'Ease In', p1x: 0.42, p1y: 0, p2x: 1, p2y: 1 },
  easeOut: { label: 'Ease Out', p1x: 0, p1y: 0, p2x: 0.58, p2y: 1 },
  easeInOut: { label: 'Ease In-Out', p1x: 0.42, p1y: 0, p2x: 0.58, p2y: 1 },
  overshoot: { label: 'Overshoot', p1x: 0.34, p1y: 1.56, p2x: 0.64, p2y: 1 },
  snap: { label: 'Alight Snap', p1x: 0.85, p1y: 0, p2x: 0.15, p2y: 1 },
};

export function createEasing(preset: Exclude<EasingPreset, 'custom'>): BezierEasing {
  const p = EASING_PRESETS[preset];
  return {
    preset,
    p1x: p.p1x,
    p1y: p.p1y,
    p2x: p.p2x,
    p2y: p.p2y,
  };
}

function cubicBezierAxis(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

function cubicBezierDerivative(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

/**
 * Evaluates a cubic-bezier(p1x, p1y, p2x, p2y) curve at normalized time x in [0, 1].
 * Supports Alight Motion overshoot curves (p1y > 1 or p2y < 0).
 */
export function solveCubicBezier(x: number, easing: BezierEasing): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (
    easing.p1x === 0 &&
    easing.p1y === 0 &&
    easing.p2x === 1 &&
    easing.p2y === 1
  ) {
    return x;
  }

  let t = x;
  for (let i = 0; i < 8; i++) {
    const currentX = cubicBezierAxis(t, easing.p1x, easing.p2x) - x;
    const dx = cubicBezierDerivative(t, easing.p1x, easing.p2x);
    if (Math.abs(currentX) < 1e-5) break;
    if (Math.abs(dx) < 1e-6) break;
    t = Math.min(1, Math.max(0, t - currentX / dx));
  }

  // Fallback bisection if Newton didn't converge cleanly
  let lo = 0;
  let hi = 1;
  if (Math.abs(cubicBezierAxis(t, easing.p1x, easing.p2x) - x) > 1e-4) {
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      const mx = cubicBezierAxis(mid, easing.p1x, easing.p2x);
      if (mx < x) lo = mid;
      else hi = mid;
      t = mid;
    }
  }

  return cubicBezierAxis(t, easing.p1y, easing.p2y);
}

export function interpolateTransformAtTime(
  base: TransformState,
  keyframes: Keyframe[],
  localTime: number
): { transform: TransformState; velocity: number } {
  if (!keyframes || keyframes.length === 0) {
    return { transform: base, velocity: 0 };
  }

  const sorted = [...keyframes].sort((a, b) => a.time - b.time);

  if (localTime <= sorted[0].time) {
    const first = sorted[0];
    return {
      transform: {
        x: first.x,
        y: first.y,
        scale: first.scale,
        rotation: first.rotation,
        opacity: first.opacity,
      },
      velocity: 0,
    };
  }

  const last = sorted[sorted.length - 1];
  if (localTime >= last.time) {
    return {
      transform: {
        x: last.x,
        y: last.y,
        scale: last.scale,
        rotation: last.rotation,
        opacity: last.opacity,
      },
      velocity: 0,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (localTime >= k0.time && localTime <= k1.time) {
      const span = Math.max(0.0001, k1.time - k0.time);
      const rawT = (localTime - k0.time) / span;
      const easedT = solveCubicBezier(rawT, k1.easing);
      const easedPrev = solveCubicBezier(Math.max(0, rawT - 0.02), k1.easing);
      const deltaRate = Math.abs(easedT - easedPrev) / 0.02;

      const motionMag =
        Math.hypot(k1.x - k0.x, k1.y - k0.y) +
        Math.abs(k1.scale - k0.scale) * 0.5 +
        Math.abs(k1.rotation - k0.rotation) / 90;

      return {
        transform: {
          x: k0.x + (k1.x - k0.x) * easedT,
          y: k0.y + (k1.y - k0.y) * easedT,
          scale: k0.scale + (k1.scale - k0.scale) * easedT,
          rotation: k0.rotation + (k1.rotation - k0.rotation) * easedT,
          opacity: Math.min(1, Math.max(0, k0.opacity + (k1.opacity - k0.opacity) * easedT)),
        },
        velocity: Math.min(1.5, deltaRate * motionMag),
      };
    }
  }

  return { transform: base, velocity: 0 };
}

/**
 * CapCut / Alight Motion style velocity curve time remapping.
 * Maps normalized clip progress u in [0, 1] -> source progress in [0, 1].
 */
export function evaluateVelocityProgress(
  u: number,
  curve: VelocityCurveType
): number {
  const t = Math.min(1, Math.max(0, u));
  switch (curve) {
    case 'hero': {
      // Fast burst in -> dramatic slow-mo middle -> fast snap out
      return solveCubicBezier(t, {
        preset: 'custom',
        p1x: 0.12,
        p1y: 0.88,
        p2x: 0.88,
        p2y: 0.12,
      });
    }
    case 'bullet': {
      // Rapid acceleration then slow-motion freeze impact
      return solveCubicBezier(t, {
        preset: 'custom',
        p1x: 0.08,
        p1y: 0.94,
        p2x: 0.35,
        p2y: 0.96,
      });
    }
    case 'montage': {
      // Rhythmic double-pulse speed ramp
      const wave = Math.sin(t * Math.PI * 4) * 0.05;
      return Math.min(1, Math.max(0, t + wave));
    }
    case 'flashIn': {
      return solveCubicBezier(t, {
        preset: 'custom',
        p1x: 0.1,
        p1y: 0.9,
        p2x: 0.25,
        p2y: 1.0,
      });
    }
    case 'flashOut': {
      return solveCubicBezier(t, {
        preset: 'custom',
        p1x: 0.75,
        p1y: 0.0,
        p2x: 0.9,
        p2y: 0.1,
      });
    }
    default:
      return t;
  }
}
