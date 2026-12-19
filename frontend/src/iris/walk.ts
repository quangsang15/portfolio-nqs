import { MathUtils } from "three";
import type { Guide } from "./guide";
const { lerp, smoothstep: smooth } = MathUtils;
type Box = Pick<DOMRect, "left" | "width" | "height" | "top">;

export const walkDuration = 1.92;

export function writerSpot(height: number, panel: Box, field: Box) {
  // Place the soles on the lower shelf of glass, with room for the
  // right elbow and the moving nib. A direct visit starts here.
  const size = Math.min(height * 0.553, panel.width * 1.17, panel.left * 2.48);
  const y = Math.min(
    height * 0.802,
    field.top + Math.min(field.height * 0.56, 58) + size * 0.475,
  );
  return { x: panel.left - 0.163 * size, y, size };
}

export type Stance = {
  right: { x: number; y: number; roll: number };
  left: { x: number; y: number; roll: number };
  turn: number;
  counter: number;
  fingers: number;
};
type Mark = Pick<Guide, "x" | "y" | "size">;
const foot = (p: Mark, side: number) => ({
  x: p.x + side * 0.0728 * p.size,
  y: p.y,
  roll: 0,
});

export function atRail(spot: Mark): Stance {
  // Feet are staggered behind the glass before the hand lets go.
  return {
    right: foot(spot, -1),
    left: { x: spot.x, y: spot.y, roll: 0 },
    turn: 0,
    counter: 0,
    fingers: 1,
  };
}
export function planted(spot: Mark): Stance {
  return {
    right: foot(spot, -1),
    left: foot(spot, 1),
    turn: 1,
    counter: 0,
    fingers: 0,
  };
}

// One reversible clock for both directions. A supporting foot stays in
// screen space while the other clears the shallow step beside the panel.
export function walkBetween(rail: Guide, desk: Guide, t: number): Guide {
  if (t <= 0) return rail;
  if (t >= walkDuration) return desk;
  const leave = smooth(t, 0.092, 0.398);
  const open = smooth(t, 0.012, 0.196);
  const travel = smooth(t, 0.17, 1.17);
  const forward = smooth(t, 0.306, 0.848);
  const follow = smooth(t, 0.848, 1.344);
  const progress = travel * 0.72 + 0.14 * (forward + follow);
  const size = lerp(rail.size, desk.size, progress);
  const turn = smooth(t, 0.805, 1.456);
  const swing = Math.sin(Math.PI * forward) - Math.sin(Math.PI * follow);
  const step = (side: number, phase: number) => {
    const start = atRail(rail)[side > 0 ? "left" : "right"],
      end = foot(desk, side);
    const roll = Math.sin(Math.PI * phase);
    return {
      x: lerp(start.x, end.x, phase),
      y: lerp(start.y, end.y, phase) - size * 0.048 * roll,
      roll,
    };
  };
  const right = step(-1, forward),
    left = step(1, follow);
  const arm = smooth(t, 1.325, 1.765);
  const take = smooth(t, 1.56, 1.81);
  const ready = smooth(t, 1.25, 1.63);
  const pen =
    arm && desk.pen
      ? { ...desk.pen, hold: take, down: desk.pen.down * take }
      : undefined;
  const x = lerp(rail.x, desk.x, progress) - size * 0.008 * swing;
  // Bend the knees in double support. Keep the pelvis low enough that
  // the straight leg reaches the planted shoe without stretching.
  const ground = (shoe: Stance["left"], side: number) => {
    const d = (shoe.x - x) / size - side * 0.044;
    return (
      shoe.y + size * (0.4582 - Math.sqrt(Math.max(0.04, 0.4592 ** 2 - d * d)))
    );
  };
  const y = Math.max(
    lerp(rail.y, desk.y, smooth(t, 0.31, 1.095)),
    ground(right, -1),
    ground(left, 1),
  );
  return {
    ...desk,
    x,
    y,
    size,
    air: 0,
    yaw: 0,
    support: 0,
    pen,
    writingArm: arm,
    stance: { right, left, turn, counter: swing, fingers: 1 - open },
    grip: rail.grip * (1 - leave),
    reach: rail.reach * (1 - open),
    targetX: lerp(rail.targetX, desk.targetX, ready),
    targetY: lerp(rail.targetY, desk.targetY, ready),
    stride: lerp(rail.stride, desk.stride, progress),
    breath: lerp(rail.breath ?? 0, desk.breath ?? 0, travel),
    smile: (rail.smile ?? 0) * (1 - open),
    drive: rail.drive * (1 - leave),
    shadow: smooth(t, 0.705, 1.318) * desk.shadow,
    settle:
      rail.settle * (1 - leave) +
      0.18 * Math.sin(Math.PI * leave) +
      0.14 * Math.sin(Math.PI * follow),
  };
}
