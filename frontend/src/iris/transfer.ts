import { MathUtils } from "three";
import type { Guide } from "./guide";
const { lerp, smoothstep: smooth } = MathUtils;

// The palm loads the rail first. The feet clear its outside edge before
// the free arm comes forward. The return trip starts by lifting the nib.
export function railTransfer(
  from: Guide,
  to: Guide,
  time: number,
  back: boolean,
): Guide {
  if (time <= 0) return from;
  if (time >= 1.5) return to;
  const lift = 0.24 * (1 - from.air);
  const t = time - lift;
  const clear = smooth(
    time,
    Math.max(0, lift - 0.132),
    lift + 0.122 + 0.17 * from.air,
  );
  const land = smooth(t, 0.635, 0.92);
  const flight = Math.sin(Math.PI * smooth(t, -0.046, 0.85));
  const launch =
    smooth(time, 0, Math.max(0.012, lift * 0.71)) *
    (1 - smooth(t, -0.076, 0.084)) *
    (1 - from.air);
  const impact = smooth(t, 0.728, 0.867) * (1 - smooth(t, 0.867, 1.21));
  const span = Math.min(from.size, to.size);
  const travel = smooth(t, Math.max(-lift, -0.032), 0.8);
  const edge = to.panel?.left ?? from.panel?.left ?? Math.min(from.x, to.x);
  // Keep enough negative space for the tucked leg. On narrow screens
  // shorten the detour rather than sending the head out of the viewport.
  const outside = Math.max(
    span * 0.2,
    edge - Math.min(0.346 * span, edge * 0.51),
  );
  const out = smooth(t, Math.max(-lift, -0.035), 0.424),
    inside = smooth(t, 0.41, 0.842);
  const dx = lerp(lerp(from.x, outside, out), to.x, inside);
  const pad = span * (1 - from.air);
  const size =
    lerp(from.size, to.size, smooth(t, 0.26, 0.84)) *
    (1 - 0.075 * flight * (1 - from.air));
  const head = lerp(from.y - from.size, to.y - to.size, travel);
  const arc = Math.sin(Math.PI * Math.min(1, Math.max(0, t / 0.807)));
  const release = 1 - smooth(time, 0.018, 0.26);
  const contact = smooth(t, 0.69, 1.065);
  const nib = (to.pen?.hold ?? 0) * smooth(t, 0.971, 1.156);
  // Solve the wrist even while the nib is retracted. Waiting for the
  // pen to appear would skip the first part of the reaching motion.
  const pen = contact ? to.pen : release ? from.pen : undefined;
  const dir = back ? 1 : -1;
  const passing = lerp(from.air, flight, smooth(time, 0, 0.25));
  return {
    ...to,
    size,
    x: dx - dir * span * 0.012 * launch,
    y:
      head +
      size -
      Math.min(pad * 0.124, Math.max(0, head - 69)) * arc +
      pad * (0.015 * launch + 0.017 * impact),
    drive: from.drive * (1 - clear),
    air: passing,
    settle:
      from.settle * (1 - smooth(time, 0, 0.17)) + 0.7 * launch + 0.84 * impact,
    stride: lerp(from.stride, to.stride, travel),
    yaw: lerp(from.yaw ?? 0, dir * 0.84 * flight, smooth(time, 0, 0.33)),
    reach:
      from.reach * (1 - smooth(time, 0, 0.16)) +
      to.reach * smooth(t, 0.93, 1.2),
    grip: from.grip * (1 - clear) + to.grip * land,
    support: (from.support ?? 0) * (1 - clear) + (to.support ?? 0) * land,
    writingArm:
      (from.writingArm ?? 0) * release + (to.writingArm ?? 0) * contact,
    targetX: lerp(from.targetX, to.targetX, travel),
    targetY: lerp(from.targetY, to.targetY, travel),
    smile: lerp(from.smile ?? 0, to.smile ?? 0, smooth(time, 0, 0.29)),
    breath: lerp(from.breath ?? 0, to.breath ?? 0, travel),
    pen: pen && { ...pen, hold: (from.pen?.hold ?? 0) * release + nib },
  };
}
