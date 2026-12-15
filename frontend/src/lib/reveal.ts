/**
 * Pure reveal mathematics for the Phase B prototype.
 *
 * Single-writer contract: GSAP ScrollTrigger writes `progress` exactly once
 * per scroll update into a mutable ref. The render loop only *reads* these
 * pure functions and applies the result to the camera and scene graph.
 * Nothing here touches the DOM, React state, or Three.js objects, so the
 * motion curve is unit-testable without a browser.
 */

export interface PointerPose {
  /** Normalised pointer position, roughly -1..1 on each axis. */
  x: number;
  y: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface SlabTransform {
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export interface Stratum {
  index: number;
  width: number;
  depth: number;
  height: number;
  band: number;
  isBrass: boolean;
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

/** Overall reveal amount (0 = closed monolith, 1 = fully opened strata). */
export function revealAmount(progress: number): number {
  return easeInOutCubic(progress);
}

/** Inner core appears only after the strata have begun to separate. */
export function coreReveal(progress: number): number {
  return easeOutCubic(clamp01((progress - 0.3) / 0.7));
}

/**
 * Per-slab transform for a given reveal amount.
 * Slabs spread vertically with a gentle alternating twist and drift, so the
 * monolith reads as opening tectonic layers rather than an exploding box.
 */
export function slabTransform(
  index: number,
  count: number,
  reveal: number,
  step: number,
): SlabTransform {
  const r = clamp01(reveal);
  const centre = (count - 1) / 2;
  const baseY = (index - centre) * step;
  const direction = index % 2 === 0 ? 1 : -1;
  return {
    x: r * Math.sin(index * 1.7) * 0.55,
    y: baseY * (1 + r * 1.85),
    z: r * Math.cos(index * 2.3) * 0.35,
    rotationY: direction * r * (0.1 + (index % 5) * 0.035),
  };
}

/** Orbit radius of the revealed work nodes around the core. */
export function nodeRadius(progress: number): number {
  return lerp(1.15, 3.15, coreReveal(progress));
}

/** Camera pose: a slow push-in plus a restrained pointer lean. */
export function cameraPose(progress: number, pointer: PointerPose): CameraPose {
  const e = easeInOutCubic(progress);
  const px = Math.max(-1, Math.min(1, pointer.x));
  const py = Math.max(-1, Math.min(1, pointer.y));
  const settle = 1 - e * 0.35;
  return {
    position: [
      lerp(-0.4, 0.3, e) + px * 0.65 * settle,
      lerp(1.7, 0.35, e) + py * 0.3 * settle,
      lerp(10.6, 9.5, e),
    ],
    target: [lerp(0, 0, e), lerp(0.5, 0.05, e), 0],
  };
}

/** Deterministic PRNG so strata layout is identical on every load. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedural strata layout. Thin brass bands occur at a fixed irregular
 * rhythm; all other dimensions come from the seeded generator, never from
 * Math.random, so the silhouette is reproducible and testable.
 */
export function strataLayout(seed: number, count: number): Stratum[] {
  const random = mulberry32(seed);
  const strata: Stratum[] = [];
  for (let i = 0; i < count; i += 1) {
    const isBrass = i === 4 || i === 9 || i === 13;
    strata.push({
      index: i,
      width: isBrass ? 5.3 + random() * 0.3 : 3.4 + random() * 1.7,
      depth: isBrass ? 1.5 + random() * 0.3 : 1.9 + random() * 1.1,
      height: isBrass ? 0.07 : 0.26 + random() * 0.1,
      band: i % 5,
      isBrass,
    });
  }
  return strata;
}
