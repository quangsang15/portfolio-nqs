import { MathUtils, type BufferGeometry } from "three";

// A01–A03 carry the timeline, labels and walker. Keep them still.
export const carriesTrail = (k: number, back: boolean) => !back && k < 0.13;

// Store two quadrature poses per motion. A rotating pair of weights traces
// an ellipse at every vertex. The phase advances along the real sheet, so its
// crests travel continuously and raycasting sees exactly what the mirror sees.
export function currents(
  source: BufferGeometry,
  timeline: Float32Array,
  k: number,
  back: boolean,
) {
  const { position, uv } = source.attributes;
  const size = position.count * 3;
  const roll = new Float32Array(size),
    lift = new Float32Array(size);
  const flow = new Float32Array(size),
    swell = new Float32Array(size);
  const stream = back ? 1 : k < 0.58 ? 0 : 2;
  const fixed = carriesTrail(k, back);
  const speed = stream === 0 ? 1.56 : stream === 1 ? 1.12 : 1.86;

  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i) - 0.5,
      j = i * 3;
    // The foot stays seated. Bank B curls back into the eye from the
    // opposite side, with progressively later arcs at greater depths.
    const angle = 6.15 * u + 1.88 * k + (back ? Math.PI : 0) + v * 0.43;
    const a = Math.cos(angle),
      b = Math.sin(angle);
    const radius =
      (16 - position.getZ(i)) *
      MathUtils.smoothstep(u, 0, 0.19) *
      (0.015 + 0.045 * Math.sin(Math.PI * u)) *
      (1 + 0.26 * v);
    roll[j] = radius * a;
    lift[j] = radius * b;
    roll[j + 1] = radius * 0.66 * b;
    lift[j + 1] = -radius * 0.66 * a;
    roll[j + 2] = radius * (1.38 * b - 0.56 * a);
    lift[j + 2] = radius * (-1.38 * a - 0.56 * b);

    // Stagger crests across banks, then let each stream run at its own rate.
    if (fixed) continue;
    const x = (back ? 1 - u : u) * 1.26 - 0.13;
    const phase =
      (stream === 0 ? 11.4 : stream === 1 ? 8.9 : 15.3) * x +
      stream * 2.19 +
      k * 1.21 +
      v * 0.66;
    const distance = 16 - timeline[j + 2];
    const height = Math.min(
      distance * (stream === 2 ? 0.056 : 0.077),
      timeline[j + 1] * 0.86,
    );
    const c = Math.cos(phase),
      s = Math.sin(phase);
    flow[j] = 0.018 * distance * c;
    swell[j] = 0.018 * distance * s;
    flow[j + 1] = height * s;
    swell[j + 1] = -height * c;
    flow[j + 2] = 0.075 * distance * c;
    swell[j + 2] = 0.075 * distance * s;
  }
  return (
    out: { [index: number]: number },
    time: number,
    spin: number,
    water: number,
  ) => {
    if (spin > 0) {
      const x = spin * Math.cos(time),
        y = spin * Math.sin(time);
      for (let j = 0; j < size; j++) out[j] += roll[j] * x + lift[j] * y;
    }
    if (water > 0 && !fixed) {
      const x = water * Math.cos(speed * time),
        y = water * Math.sin(speed * time);
      for (let j = 0; j < size; j++) out[j] += flow[j] * x + swell[j] * y;
    }
  };
}
