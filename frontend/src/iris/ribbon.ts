import { MathUtils, type Mesh, type BufferGeometry } from "three";

// Lay each of the 24 existing grids along two different rails. The viewing
// plane at z=16 is one unit wide at unit distance (the original 16:9 lens).
// Keep perspective, thickness and twist through v so oblique views, picking
// and the reflected camera all see the same moving surface.
export function rail(x: number, k: number, b: boolean, history: boolean) {
  const phase = x * 2 * Math.PI;
  if (history) {
    const path =
      0.802 -
      0.36 * MathUtils.smoothstep(x, 0.2, 0.73) +
      0.035 * Math.sin(phase * 1.83 - 0.8);
    return (
      path + (b ? -1 : 1) * k * (0.098 * Math.cos(phase * 1.24 - 0.8) + 0.035)
    );
  }
  return b
    ? 0.677 +
        0.132 * Math.sin(phase - 0.61) +
        0.235 * MathUtils.smoothstep(x, 0.71, 1.04) +
        k * (0.136 * Math.cos(phase + 0.54) - 0.041)
    : 0.48 +
        0.157 * Math.sin(phase - 0.12) +
        0.009 * MathUtils.smoothstep(x, 0.68, 0.93) +
        k * (0.1 * Math.sin(phase + 0.16) - 0.022);
}
function bend(source: BufferGeometry, k: number, b: boolean, history: boolean) {
  const uv = source.attributes.uv;
  const pts = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i),
      v = uv.getY(i) - 0.5;
    const x = (b ? 1 - u : u) * 1.26 - 0.13;
    const theta = x * 6.28 + (b ? 2.2 : 0) + (history ? 1 : 0);
    const y =
      rail(x, k, b, history) +
      v * (history ? 0.083 : 0.103) * (0.9 + 0.38 * Math.cos(theta));
    const z =
      (b ? 3.55 : 1.1) -
      k * 5.4 +
      Math.sin(theta) * 1.15 +
      v * (0.9 + Math.sin(theta) * 0.63);
    const distance = 16 - z;
    pts[i * 3] = (x - 0.5) * distance;
    pts[i * 3 + 1] = Math.max(0.015, 2.72 + (0.619 - y) * 0.5625 * distance);
    pts[i * 3 + 2] = z;
  }
  return pts;
}
export function prepareRibbon(
  source: BufferGeometry,
  k: number,
  sideB: boolean,
) {
  const base = source.attributes.position.array;
  const projects = bend(source, k, sideB, false),
    timeline = bend(source, k, sideB, true);
  let shape = 0,
    route = 0;
  return (mesh: Mesh, wave: number, track: number) => {
    if (wave === shape && track === route) return;
    shape = wave;
    route = track;
    const geometry = mesh.geometry;
    const { position } = geometry.attributes;
    const p = position.array;
    if (wave === 0 && track === 0) p.set(base);
    else
      for (let i = 0; i < p.length; i++) {
        p[i] =
          base[i] * (1 - wave - track) +
          projects[i] * wave +
          timeline[i] * track;
      }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    // Three caches both bounds. Clear the box too for raycasting after a fold.
    geometry.boundingBox = null;
    geometry.computeBoundingSphere();
  };
}
