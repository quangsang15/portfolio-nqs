import { journal } from "./copy";
import { makeTrail } from "./trail";

export const trail = makeTrail(journal.vi.phases);
export const chapters = [
  "home",
  "style",
  "projects",
  "architecture",
  "iris",
  "timeline",
  "connect",
  "message",
  "journey",
  "share",
  "openstore",
] as const;
export type Chapter = (typeof chapters)[number];
export type Wing = "wave" | "return";
export type Pose = { yaw: number; pitch: number };
export type Stop = { depth: number; wing: Wing };
// Stable scene indices keep the existing camera poses and saved fragments.
// The main navigation has six stops. All project details belong to step 04.
export const routeOrder = [0, 1, 8, 2, 6, 7] as const;
export function sectionOf(depth: number) {
  return routeOrder.findIndex(
    (i) => i === ([3, 4, 5, 9, 10].includes(depth) ? 2 : depth),
  );
}
// Keep the keyboard on the same project when leaving any of its detail views.
export function projectForReturn(from: Chapter, to: Chapter) {
  if (to !== "projects") return null;
  if (from === "openstore") return "openstore";
  if (["iris", "timeline", "architecture", "share"].includes(from))
    return "iris";
  return null;
}
export const clamp = (n: number, low = 0, high = 1) =>
  Math.min(high, Math.max(low, n));

// Additional views stay addressable without adding steps to the main index.
const pages: Record<string, string[]> = {
  style: ["light", "motion"],
  journey: journal.vi.phases.map((phase) => phase.id),
  iris: ["overview", "structure", "live"],
  architecture: ["software", "webgl", "systems"],
  timeline: ["model", "light", "input", "reflection"],
};
export function readPage(hash: string) {
  const [id, part] = hash.slice(1).split("/");
  if (id === "journey")
    return trail.find((stop) => stop.slug === part)?.phase ?? -1;
  return Array.isArray(pages[id]) ? pages[id].indexOf(part) : -1;
}
export function neighbour(depth: number, step: -1 | 1) {
  const section = sectionOf(depth);
  if (step === -1 && routeOrder[section] !== depth) return 2;
  return routeOrder[section + step] ?? 0;
}
export function readStop(hash: string): Stop {
  const [id, part, extra] = hash.slice(1).split("/");
  if (id === "about") return { depth: 0, wing: "wave" };
  const depth = chapters.findIndex(
    (key) => key === (id === "full-stack" ? "projects" : id),
  );
  if (
    depth <= 0 ||
    (part !== undefined && part !== "return" && readPage(hash) < 0) ||
    extra !== undefined
  )
    return { depth: 0, wing: "wave" };
  return { depth, wing: part === "return" ? "return" : "wave" };
}

export function localizedPath(
  lang: string,
  search: string,
  depth: number,
  wing: Wing = "wave",
  page = -1,
) {
  const part =
    pages[chapters[depth]]?.[page] ?? (wing === "return" ? "return" : "");
  const fragment =
    depth > 0 && chapters[depth]
      ? "#" + chapters[depth] + (part ? "/" + part : "")
      : "";
  return "/" + lang + search + fragment;
}

export function rotate(start: Pose, dx: number, dy: number): Pose {
  return {
    yaw: clamp(start.yaw + dx * 1.15, -0.48, 0.48),
    pitch: clamp(start.pitch + dy * 0.6, -0.16, 0.16),
  };
}

export function dragged(dx: number, dy: number) {
  return dx * dx + dy * dy >= 7 * 7;
}

// Six leaves fan out on each step. Offset the two banks slightly in time.
export function opening(depth: number, rank: number) {
  const fraction = clamp(
    (depth - Math.floor(rank / 6) - (rank % 6) * 0.068) / 0.66,
  );
  return fraction * fraction * (3 - 2 * fraction);
}

export function peelOrder(row: number) {
  // A01–15 and B01–09 share four groups of six, front to back.
  if (row < 15)
    return row < 12 ? row + Math.floor(row / 2) : 18 + (row - 12) * 2;
  const j = row - 15;
  return j < 6 ? j * 3 + 2 : 19 + (j - 6) * 2;
}
