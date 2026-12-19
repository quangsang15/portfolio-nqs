import {
  CatmullRomCurve3,
  MathUtils,
  Vector3,
  type BufferGeometry,
} from "three";

// Two rails on each side of the passage. Each control sets a location in the
// composed opening at the resting lens and a physical distance from the eye.
// The first pair of ends sit on the floor. The last pair cross above the eye.
type Rail = [number, number | null, number][];
const left: Rail[] = [
  [
    [-0.12, null, 5],
    [-0.06, 0.49, 3],
    [0.09, 0.2, 2],
    [0.29, 0.025, 2.8],
    [0.65, -0.19, 2],
    [1.14, -0.19, -2],
  ],
  [
    [0.18, null, 2],
    [0.239, 0.535, 0.7],
    [0.21, 0.367, -0.5],
    [0.34, 0.206, -1.4],
    [0.67, 0.112, -4],
    [1.14, -0.055, -7],
  ],
];
const right: Rail[] = [
  [
    [0.7, null, -0.8],
    [0.83, 0.601, -1.1],
    [0.76, 0.4, -2],
    [0.813, 0.22, -3],
    [0.668, 0.14, -6],
    [0.24, -0.11, -10],
  ],
  [
    [1.15, null, 4.6],
    [1.016, 0.47, 4.1],
    [1.1, 0.345, 3],
    [1.08, 0.064, 1.9],
    [0.76, -0.145, 0.4],
    [0.33, -0.2, -2],
  ],
];

function rail(points: Rail) {
  return new CatmullRomCurve3(
    points.map(([x, y, z]) => {
      const d = 9.6 - z;
      return new Vector3(
        (x - 0.5) * d,
        y === null ? 0 : 1.42 + (0.643 - y) * d * 0.5625,
        z,
      );
    }),
  );
}
const banks = [left.map(rail), right.map(rail)];

// Keep the original leaf topology, UVs and picking. The last seven leaves
// curl into rings beyond the witness and become the far edge of the room.
export function vault(source: BufferGeometry, k: number, sideB: boolean) {
  const { uv } = source.attributes;
  const points = new Float32Array(uv.count * 3);
  const [outer, inner] = banks[Number(sideB)];
  const a = new Vector3(),
    b = new Vector3();
  const side = sideB ? 1 : -1;
  let prev = -1;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i);
    if (k > 0.68) {
      const t = (k - 0.68) / 0.32;
      // Closed rings tilt above a column of light. Both ends meet on
      // the far side so a raised bank can never split a ring in half.
      const column = k > 0.999;
      const arc = 2 * Math.PI * u;
      const r = column
        ? (sideB ? 0.74 : 0.95) + 0.15 * v
        : 2.3 + 0.42 * t + 0.075 * v;
      points[i * 3] = r * Math.sin(arc);
      points[i * 3 + 1] = column
        ? v * 1.04
        : 0.85 +
          0.17 * t +
          0.216 * v +
          0.27 * Math.cos(arc) +
          0.16 * Math.sin(arc);
      points[i * 3 + 2] = -9.65 - r * Math.cos(arc);
      continue;
    }
    if (u !== prev) {
      outer.getPoint(u, a);
      inner.getPoint(u, b);
      prev = u;
    }
    const z = MathUtils.lerp(a.z, b.z, v);
    const back = k * (7 + 2 * Math.sin(u * Math.PI));
    const flare = Math.sin(v * Math.PI) * Math.sin(u * 5 + 0.9 * k);
    points[i * 3] =
      MathUtils.lerp(a.x, b.x, v) * (1 + (0.76 * back) / (9.6 - z)) +
      side * (k * (-0.02 + 1.97 * Math.cos(u * 5.3)) + 0.39 * flare);
    points[i * 3 + 1] = Math.max(
      0,
      MathUtils.lerp(a.y, b.y, v) *
        (1 + k * (0.55 + 0.23 * Math.cos(7 * u + side))) +
        0.36 * flare * u,
    );
    points[i * 3 + 2] = z - back + 0.32 * flare;
  }
  return points;
}

// Earlier leaves unwind first. The return journey and a cancelled pull
// traverse this same function backwards without a second animation clock.
export function unfold(amount: number, rank: number) {
  const offset = (0.29 * rank) / 23;
  return MathUtils.smootherstep(amount, offset, 0.76 + offset * 0.82);
}

export function approach(amount: number) {
  return Math.sin(Math.PI * amount) ** 2;
}
