import { Vector3, type Camera, type Mesh } from "three";
import type { Mode } from "./gestures";
import type { Wing } from "./journey";

type Point = { x: number; y: number };
const point = new Vector3();
// Locate a point *on* the tessellated glass. Use a sparse sample of the actual
// grid so labels can follow visible leaves even as their tips move off screen.
function anchor(
  meshes: Mesh[],
  camera: Camera,
  w: number,
  h: number,
  right: boolean,
  mode: Mode,
) {
  const portrait = w / h <= 1.1;
  const x =
    w *
    (mode === "trace"
      ? right
        ? 0.61
        : 0.24
      : mode === "hold"
        ? 0.6
        : right
          ? portrait
            ? 0.81
            : 0.84
          : 0.16);
  const y =
    mode === "trace"
      ? h * (portrait ? 0.405 : right ? 0.774 : 0.52)
      : mode === "hold"
        ? h * (portrait ? 0.36 : 0.49)
        : h *
          (portrait
            ? right
              ? 0.32
              : 0.225
            : right
              ? mode === "choose"
                ? 0.62
                : 0.59
              : 0.405);
  let best = Infinity;
  let result: (Point & { mesh: Mesh }) | null = null;
  for (const id of right ? [15, 16, 17] : [0, 1, 2]) {
    const mesh = meshes[id],
      vertices = mesh.geometry.attributes.position;
    for (let i = 0; i < vertices.count; i += 7) {
      point.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      if (point.y < 0.18) continue;
      point.project(camera);
      const px = (point.x + 1) * w * 0.5,
        py = (1 - point.y) * h * 0.5;
      if (
        Math.abs(point.z) > 1 ||
        px < 47 ||
        px > w - 47 ||
        py < Math.min(h * 0.2, 92) ||
        py > h * (portrait ? 0.42 : 0.765)
      )
        continue;
      const score = (x - px) ** 2 + (y - py) ** 2;
      if (score < best) {
        best = score;
        result = { x: px, y: py, mesh };
      }
    }
  }
  return result;
}
function place(el: HTMLElement | null, p: Point | null) {
  if (!el) return;
  el.style.visibility = p ? "visible" : "hidden";
  if (p)
    el.style.transform =
      "translate(" + p.x + "px," + p.y + "px) translate(-50%,-50%)";
}
function path(a: Point, b: Point, y: number) {
  return (
    "M" +
    a.x +
    " " +
    a.y +
    " C" +
    a.x +
    " " +
    y +
    " " +
    b.x +
    " " +
    y +
    " " +
    b.x +
    " " +
    b.y
  );
}
export function projectGuides(
  node: HTMLDivElement,
  camera: Camera,
  meshes: Mesh[],
  size: { width: number; height: number },
  mode: Mode,
  focus: Vector3,
  progress: number,
  hold: number,
  mix: number,
  origin: Wing | null,
  pointer: Point | null,
  joined: boolean,
  targets: Map<Mesh, Point>,
) {
  targets.clear();
  if (mode !== "trace") {
    delete node.dataset.origin;
    delete node.dataset.joined;
  }
  const { width: w, height: h } = size;
  node.style.opacity = String(Math.max(0, 1 - Math.abs(progress) * 2.3));
  if (mode === "compare") {
    const input = node.querySelector("input");
    if (input) {
      const percent = Math.round(mix * 100);
      input.value = String(percent);
      input.setAttribute(
        "aria-valuetext",
        percent +
          "% " +
          input.dataset.wire +
          ", " +
          (100 - percent) +
          "% " +
          input.dataset.light,
      );
      const label = node.querySelector("[data-percent]");
      if (label && label.textContent !== percent + "%")
        label.textContent = percent + "%";
    }
    node.style.setProperty("--split", mix * 100 + "%");
    return;
  }
  const a = node.querySelector<HTMLElement>('[data-side="wave"]');
  const b = node.querySelector<HTMLElement>('[data-side="return"]');
  if (mode === "pull") {
    point.copy(focus).project(camera);
    const x = (point.x + 1) * w * 0.5,
      y = (1 - point.y) * h * 0.5;
    const onScreen = x > 55 && x < w - 55 && y > 70 && y < h - 85;
    if (onScreen) targets.set(meshes[0], { x, y });
    place(a, onScreen ? { x, y } : null);
    return;
  }
  const left = a ? anchor(meshes, camera, w, h, false, mode) : null;
  const right = anchor(meshes, camera, w, h, true, mode);
  if (left) targets.set(left.mesh, left);
  if (right) targets.set(right.mesh, right);
  place(a, left);
  place(b, right);
  const clock = node.querySelector("[data-clock]");
  if (clock) clock.setAttribute("stroke-dashoffset", String(1 - hold));
  if (mode !== "trace") return;
  const route = node.querySelector("[data-route]"),
    live = node.querySelector("[data-live]");
  const floor = h * (w / h <= 1.1 ? 0.42 : 0.855);
  route?.setAttribute("d", left && right ? path(left, right, floor) : "");
  const start = origin === "wave" ? left : right,
    goal = origin === "wave" ? right : left;
  const end = joined ? goal : pointer;
  live?.setAttribute(
    "d",
    origin && start && end ? path(start, end, floor) : "",
  );
  node.dataset.origin = origin ?? "";
  node.dataset.joined = String(joined);
}

// Anchor the cards to persistent UV samples on the moving meshes. Limit
// callout travel so links remain reachable even after a large orbit.
export function projectCards(
  node: HTMLElement,
  camera: Camera,
  meshes: Mesh[],
  width: number,
  height: number,
  depth: number,
  step: number,
) {
  const mobile = width / height <= 1.1;
  const sample = (id: number, u: number, v: number) => {
    const m = meshes[id];
    point
      .fromBufferAttribute(
        m.geometry.attributes.position,
        Math.round(140 * u) * 11 + v,
      )
      .applyMatrix4(m.matrixWorld)
      .project(camera);
    return { x: (1 + point.x) * 0.5, y: (1 - point.y) * 0.5 };
  };
  const limit = (x: number, lo: number, hi: number) =>
    Math.max(lo, Math.min(x, hi));
  const coords = [
    [3, 0.495, 7],
    [15, 0.37, 6],
    [16, 0.144, 8],
  ];
  node.querySelectorAll<HTMLElement>("[data-anchor]").forEach((card, i) => {
    const type =
      depth === 2
        ? "card"
        : depth === 5 || depth === 8
          ? "milestone"
          : "interest";
    let x, y, dot;
    if (type === "interest") {
      const [id, u, v] = coords[i];
      dot = sample(id, u, v);
      x = [0.697, 0.774, 0.758][i] + limit(dot.x - 0.68, -0.055, 0.025);
      y =
        [0.225, 0.435, 0.777][i] +
        limit(dot.y - [0.28, 0.55, 0.68][i], -0.06, 0.054);
    } else if (type === "milestone") {
      const pos = 0.156 + i * 0.229;
      dot = sample(0, (pos + 0.13) / 1.26, 5);
      x = limit(dot.x, pos - 0.013, pos + 0.013);
      y =
        depth === 8
          ? limit(dot.y - 0.1, 0.32, i === 1 ? 0.625 : 0.69)
          : limit(dot.y - 0.109, 0.32, 0.695);
    } else {
      const pos = 0.494 + i * 0.253;
      const a = sample(0, (pos + 0.13) / 1.26, 6);
      const b = sample(15, 1 - (pos + 0.13) / 1.26, 4);
      dot = { x: a.x * 0.55 + b.x * 0.45, y: a.y * 0.55 + b.y * 0.45 };
      x = limit(dot.x, pos - 0.009, pos + 0.009);
      y = limit(dot.y, 0.47, 0.562);
    }
    card.dataset.lit = String(i === step);
    card.style.setProperty("--px", x * 100 + "%");
    card.style.setProperty("--py", y * 100 + "%");
    const path = node.querySelector<SVGPathElement>('[data-line="' + i + '"]');
    if (!path) return;
    const px = dot.x * width,
      py = dot.y * height;
    const ax = x * width,
      ay = y * height;
    path.setAttribute(
      "d",
      mobile
        ? ""
        : "M" +
            px +
            " " +
            py +
            " L" +
            (type === "interest" ? ax - 26 : ax) +
            " " +
            ay +
            " H" +
            ax,
    );
    const ring = node.querySelector<SVGGElement>('[data-dot="' + i + '"]');
    ring?.setAttribute("transform", "translate(" + px + " " + py + ")");
    if (ring) ring.dataset.lit = String(i === step);
  });
}
