import { clamp, type Wing } from "./journey";

export const holdMs = 1050;
export const unlock = 0.82;
export const glassModes = [
  "pull",
  "choose",
  "trace",
  "hold",
  "compare",
  "scrub",
  "compose",
  "replay",
  "glide",
  "orbit",
  "turn",
] as const;
export type Mode = (typeof glassModes)[number];
export const bank = (name: string): Wing =>
  name.startsWith("A") ? "wave" : "return";

export function travel(dx: number, dy: number, width: number) {
  // Ignore mostly vertical gestures so it is still possible to orbit the room.
  return clamp(
    (Math.abs(dx) - 0.7 * Math.abs(dy)) / Math.min(205, width * 0.31),
  );
}

// Lifting a glass wall brings its principle into focus. Down returns to
// the overview. Small screens need the same gesture in a shorter distance.
export function liftPane(dy: number, height: number, wing: Wing) {
  return (wing === "wave" ? -1 : 1) * clamp(-dy / Math.min(145, height * 0.21));
}

export function traceEnd(start: Wing | null, destination: Wing | null) {
  return start && destination && start !== destination ? destination : null;
}
export function compareAt(clientX: number, left: number, width: number) {
  return clamp((clientX - left) / width, 0, 1);
}

export function ripple(rank: number, phase: number, fromRight: boolean) {
  // A short travelling crest. No displacement on either settled frame.
  const lag =
    (((rank * 5) % 24) / 24) * 0.32 +
    (fromRight ? 1 - (rank % 2) : rank % 2) * 0.1;
  return Math.sin(Math.PI * clamp((phase - lag) / 0.56)) ** 2;
}
export type SceneMode = Mode;
export const modeFor = (depth: number, page: number): SceneMode =>
  depth === 4 && page !== 2 ? "orbit" : glassModes[depth];
