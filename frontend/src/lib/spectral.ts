/**
 * Pure geometry + layout for the SPECTRAL "continuum" sculpture.
 *
 * The previous revision rendered four separate ribbon meshes, which read as
 * disconnected glossy bands. This module builds ONE closed half-twisted band
 * (a Möbius loop: a single surface with a single continuous edge) whose
 * vertices exist in two aligned states — closed and open — so the reveal is
 * a GPU morph between them. No Three.js objects are created here, so the
 * topology and the morph contract are unit-testable without a browser.
 */

export interface BandOptions {
  /** Loop radius at the band's centre. */
  radius: number;
  /** Half-width of the ribbon. */
  width: number;
  /** Radial ripple amplitude; 0 gives a clean ring. */
  wave: number;
  /** Rings around the loop. */
  steps: number;
  /** Vertices across the ribbon, excluding the duplicated end. */
  across: number;
}

export interface BandGeometryData {
  positions: Float32Array;
  indices: Uint32Array;
  vertexCount: number;
  triangleCount: number;
}

export const CLOSED_BAND: BandOptions = {
  radius: 1.18,
  width: 0.5,
  wave: 0.1,
  steps: 200,
  across: 8,
};

export const OPEN_BAND: BandOptions = {
  radius: 2.0,
  width: 1.02,
  wave: 0.04,
  steps: 200,
  across: 8,
};

/**
 * Sample one point of the half-twisted band. u is the angle around the loop;
 * s is -1..1 across the ribbon. The half twist (u/2) is deliberate: it makes
 * the band a single continuous surface, closes the loop without a seam, and
 * gives the form its one continuous edge.
 */
export function bandPoint(
  u: number,
  s: number,
  options: BandOptions,
): [number, number, number] {
  const localWidth =
    options.width *
    (1 + 0.16 * Math.sin(3 * u + 0.4)) *
    Math.min(1, 1 - 0.22 * Math.sin(u * 2 + 0.8));
  const v = s * localWidth;
  const twist = u / 2;
  const radius = options.radius + options.wave * Math.sin(2 * u + 0.6);
  const radial = radius + v * Math.cos(twist);
  return [
    radial * Math.cos(u),
    radial * Math.sin(u),
    v * Math.sin(twist) + options.wave * 0.35 * Math.cos(3 * u),
  ];
}

function ringIndex(i: number, j: number, across: number): number {
  return i * (across + 1) + j;
}

/**
 * Build the closed band. Rings are sampled 0..steps-1; the loop closes by
 * joining the last ring to the first with the width order reversed — exactly
 * what the half twist requires, so the surface is continuous with no doubled
 * seam vertices.
 */
export function buildBand(
  options: BandOptions = CLOSED_BAND,
): BandGeometryData {
  const { steps, across } = options;
  const positions = new Float32Array(steps * (across + 1) * 3);
  let p = 0;
  for (let i = 0; i < steps; i += 1) {
    const u = (i / steps) * Math.PI * 2;
    for (let j = 0; j <= across; j += 1) {
      const s = -1 + (2 * j) / across;
      const [x, y, z] = bandPoint(u, s, options);
      positions[p] = x;
      positions[p + 1] = y;
      positions[p + 2] = z;
      p += 3;
    }
  }

  const indices = new Uint32Array(steps * across * 6);
  let n = 0;
  for (let i = 0; i < steps; i += 1) {
    const next = (i + 1) % steps;
    for (let j = 0; j < across; j += 1) {
      const a = ringIndex(i, j, across);
      const b = ringIndex(i, j + 1, across);
      // Seam ring: mirror the width index so the half twist joins correctly.
      const c =
        next === 0
          ? ringIndex(0, across - j, across)
          : ringIndex(next, j, across);
      const d =
        next === 0
          ? ringIndex(0, across - j - 1, across)
          : ringIndex(next, j + 1, across);
      indices[n] = a;
      indices[n + 1] = b;
      indices[n + 2] = c;
      indices[n + 3] = b;
      indices[n + 4] = d;
      indices[n + 5] = c;
      n += 6;
    }
  }

  return {
    positions,
    indices,
    vertexCount: positions.length / 3,
    triangleCount: indices.length / 3,
  };
}

/** The single continuous boundary edge, sampled over 0..4π (two loop turns). */
export function bandEdge(
  options: BandOptions,
  samples = 360,
): Array<[number, number, number]> {
  const points: Array<[number, number, number]> = [];
  for (let i = 0; i <= samples; i += 1) {
    const u = (i / samples) * Math.PI * 4;
    points.push(bandPoint(u, 1, options));
  }
  return points;
}

/**
 * Linear morph between the closed and open vertex states. This mirrors what
 * the GPU does with morphTargetInfluences[0], so tests can assert the same
 * interpolation is finite and bounded.
 */
export function morphPositions(
  closed: Float32Array,
  open: Float32Array,
  t: number,
): Float32Array {
  if (closed.length !== open.length) {
    throw new Error("Morph states must have identical vertex counts");
  }
  const clamped = Math.min(1, Math.max(0, t));
  const out = new Float32Array(closed.length);
  for (let i = 0; i < closed.length; i += 1) {
    out[i] = closed[i] + (open[i] - closed[i]) * clamped;
  }
  return out;
}

/** Three connection points sit on a shallow arc across the opened void. */
export function nodePosition(
  index: number,
  count: number,
): [number, number, number] {
  const spread = 1.05;
  return [(index - (count - 1) / 2) * spread, -0.15 + (index % 2) * 0.55, 0.7];
}
