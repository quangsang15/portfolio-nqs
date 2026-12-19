import { currents } from "./currents";
import { vault } from "./vault";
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
    ? 0.81 -
        0.27 * MathUtils.smoothstep(x, 0.28, 0.92) +
        0.096 * Math.sin(phase * 1.8 + 1.7) +
        k * (0.072 * Math.cos(phase + 0.54) - 0.038)
    : 0.79 -
        0.42 * MathUtils.smoothstep(x, 0.12, 0.8) +
        0.106 * Math.cos(phase * 1.63 + 0.13) +
        k * (0.095 * Math.sin(phase + 0.72) - 0.044);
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
  const chamber = vault(source, k, sideB);
  const projects = bend(source, k, sideB, false),
    timeline = bend(source, k, sideB, true);
  const animate = currents(source, timeline, k, sideB);
  let lastMotion = false;
  let shape = 0,
    route = 0,
    portal = 0;
  return (
    mesh: Mesh,
    wave: number,
    track: number,
    opening = 0,
    time = 0,
    spin = 0,
    water = 0,
  ) => {
    const moving = spin > 0 || water > 0;
    if (
      !moving &&
      !lastMotion &&
      wave === shape &&
      track === route &&
      opening === portal
    )
      return;
    lastMotion = moving;
    portal = opening;
    shape = wave;
    route = track;
    const geometry = mesh.geometry;
    const { position } = geometry.attributes;
    const p = position.array;
    if (wave === 0 && track === 0 && opening === 0) p.set(base);
    else
      for (let i = 0; i < p.length; i++) {
        p[i] =
          base[i] * (1 - wave - track - opening) +
          chamber[i] * opening +
          projects[i] * wave +
          timeline[i] * track;
      }
    if (moving) animate(p, time, spin, water);
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    // Three caches both bounds. Clear the box too for raycasting after a fold.
    geometry.boundingBox = null;
    geometry.computeBoundingSphere();
  };
}
