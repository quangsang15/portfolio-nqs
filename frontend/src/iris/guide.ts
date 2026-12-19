import {
  atRail,
  planted,
  walkBetween,
  walkDuration,
  writerSpot,
  type Stance,
} from "./walk";
import { railTransfer } from "./transfer";
import { MathUtils } from "three";
import {
  greeting,
  isWriting,
  penMotion,
  writingDock,
  type PenPose,
} from "./writing";
const { smoothstep: smooth, lerp, clamp } = MathUtils;

type Bounds = Pick<
  DOMRect,
  "left" | "right" | "top" | "bottom" | "width" | "height"
>;

// All lengths are screen pixels. Both arrangements leave a strip between
// the text and the board, including stacked layouts on touch screens.
export function dock(
  width: number,
  height: number,
  heading: Bounds,
  pane: Bounds,
  message: boolean,
) {
  const portrait = width / height <= 1.1;
  const margin = portrait ? 6 : 12;
  const room = pane.left - (portrait ? 0 : heading.right) - margin;
  const size = Math.max(
    1,
    Math.min(
      height * (message ? 0.38 : portrait ? 0.24 : 0.307),
      room / (message ? 0.71 : 0.59),
      portrait ? pane.top - heading.bottom + 0.62 * pane.height : Infinity,
    ),
  );
  const shoulder = pane.top + Math.min(pane.height * 0.35, 0.205 * size + 26);
  return {
    x: pane.left - (message ? 0.466 : 0.273) * size,
    y: message
      ? Math.min(height * 0.79, pane.bottom + 0.12 * size)
      : Math.min(height * 0.704, shoulder + 0.77 * size),
    size,
  };
}

// A single pass per visit. Retract the arm before the next cue. The form
// only points at editable fields, never at a disabled submission action.
export function cueAt(seconds: number, count: number) {
  const t = seconds - 2.08;
  const index = Math.floor(t / 2.06);
  const phase = t - index * 2.06;
  return {
    index,
    reach:
      index < 0 || index >= count
        ? 0
        : smooth(phase, 0.03, 0.52) * (1 - smooth(phase, 1.48, 1.98)),
  };
}

export type Guide = {
  x: number;
  y: number;
  size: number;
  targetX: number;
  targetY: number;
  reach: number;
  stride: number;
  drive: number;
  settle: number;
  grip: number;
  air: number;
  shadow: number;
  panel?: Bounds;
  yaw?: number;
  breath?: number;
  support?: number;
  writingArm?: number;
  smile?: number;
  pen?: PenPose;
  stance?: Stance;
};

const arc = (u: number) => 4 * u * (1 - u);

// Interpolate the entire pose, including both arms and the active target.
// The starting pose may itself be an interrupted jump in the other direction.
export function jump(from: Guide, to: Guide, time: number): Guide {
  if (time <= 0) return from;
  if (time >= 1.22) return to;
  const lift = 0.19 * (1 - from.air);
  const u = clamp((time - lift) / 0.69, 0, 1);
  const departure = smooth(time, 0, lift + 0.04);
  const land = smooth(time, lift + 0.59, lift + 0.72);
  const launch =
    (1 - from.air) *
    smooth(time, 0, Math.max(0.01, lift)) *
    (1 - smooth(u, 0, 0.26));
  const absorb =
    smooth(time, lift + 0.69, lift + 0.78) *
    (1 - smooth(time, lift + 0.78, 1.22));
  const span = Math.min(from.size, to.size);
  const roll = smooth(u, 0, 1);
  const inAir = u === 1 ? 0 : Math.sin(u * Math.PI);
  return {
    x: lerp(from.x, to.x, roll) - span * 0.09 * arc(u),
    y:
      lerp(from.y, to.y, u) -
      (1 - from.air) * (0.23 * span + Math.abs(to.y - from.y) * 0.26) * arc(u),
    size: lerp(from.size, to.size, roll),
    stride: lerp(from.stride, to.stride, roll),
    targetX: lerp(from.targetX, to.targetX, roll),
    targetY: lerp(from.targetY, to.targetY, roll),
    reach: from.reach * (1 - departure) + to.reach * land,
    drive: from.drive * (1 - departure),
    grip: from.grip * (1 - smooth(time, 0.04, 0.19)) + to.grip * land,
    shadow:
      from.shadow * (1 - smooth(time, lift, lift + 0.07)) +
      to.shadow * smooth(time, lift + 0.62, lift + 0.72),
    air: lerp(inAir, 1, from.air * (1 - smooth(u, 0, 0.6))),
    settle: lerp(from.settle, 0.88 * launch, departure) + absorb * 0.82,
  };
}

// Lead with the shoulders when clearing the glass. On return, keep the
// shoes tucked until the body is behind the board before catching its lip.
export function portraitJump(
  from: Guide,
  to: Guide,
  time: number,
  returning: boolean,
) {
  const pose = jump(from, to, time);
  if (time <= 0 || time >= 1.22) return pose;
  const lift = 0.19 * (1 - from.air);
  const u = clamp((time - lift) / 0.69, 0, 1);
  const flight = Math.sin(u * Math.PI);
  const start = smooth(time, 0, lift + 0.04);
  const span = Math.min(from.size, to.size);
  const slide = returning ? smooth(u, 0.04, 0.91) : smooth(u, 0, 0.81);
  const shrink = returning ? smooth(u, 0.32, 1) : smooth(time, 0, lift + 0.53);
  const size = lerp(from.size, to.size, shrink);
  const head = lerp(from.y - from.size, to.y - to.size, smooth(u, 0, 1));
  const departing = (from.pen?.hold ?? 0) * (1 - start);
  const arriving = (to.pen?.hold ?? 0) * smooth(u, 0.68, 1);
  const pen = arriving ? to.pen : departing ? from.pen : undefined;
  return {
    ...pose,
    size,
    x: lerp(from.x, to.x, slide) - span * 0.109 * flight,
    y: head + size - span * (returning ? 0.12 : 0.15) * flight * (1 - from.air),
    grip: returning ? pose.grip : from.grip * (1 - start),
    smile: lerp(from.smile ?? 0, to.smile ?? 0, start),
    pen: pen && { ...pen, hold: departing + arriving },
  };
}

export function portraitDock(height: number, pane: Bounds) {
  // At a normal desk the shirt hits the top lip just below the shoulders.
  // On shallow displays protect the site header before scaling the portrait.
  const available = Math.max(60, pane.top - Math.max(52, height * 0.112));
  const size = Math.min(
    pane.width * 1.38,
    height * 0.83,
    pane.height / 0.755,
    available / 0.275,
  );
  return {
    x: pane.left + Math.max(pane.width * 0.24, size * 0.231),
    y: pane.top + size * 0.717,
    size,
  };
}

export function createDirector(
  portraitModel = false,
  expressive = false,
  articulated = false,
  grounded = false,
) {
  let ink = penMotion();
  let bodyTime = 0;
  let walk = 0;
  let boardPose: Guide | undefined;
  let deskPose: Guide | undefined;
  let scene: string | undefined;
  let elapsed = 0,
    cueTime = 0,
    availability = 1;
  let marked: HTMLElement | null = null;
  let source: Guide | undefined;
  let frame: Guide | undefined;

  function mark(next: HTMLElement | null) {
    if (marked === next) return;
    marked?.removeAttribute("data-pointed");
    next?.setAttribute("data-pointed", "");
    marked = next;
  }
  return (
    root: HTMLElement | null | undefined,
    width: number,
    height: number,
    dt: number,
    held: boolean,
    approach?: number,
  ) => {
    // undefined = the router and canvas haven't both committed yet.
    if (root === undefined) return frame;
    const pane = root?.querySelector<HTMLElement>("[data-desk]");
    const heading = pane?.previousElementSibling;
    if (!root || !pane || !heading) {
      mark(null);
      scene = undefined;
      return frame;
    }

    bodyTime += dt;
    const changed = scene !== pane.dataset.desk;
    const message = pane.dataset.desk === "message";
    if (changed) {
      source = scene ? frame : undefined;
      if (!source) {
        walk = message ? walkDuration : 0;
        boardPose = deskPose = undefined;
      }
      scene = pane.dataset.desk;
      ink = penMotion();
      elapsed = 0;
      availability = 1;
      cueTime = source
        ? grounded
          ? 0.14
          : 0.99
        : message
          ? 1.72
          : approach !== undefined
            ? 0.7
            : 0;
      mark(null);
    } else elapsed += dt;

    const atBoard = portraitModel && !message;
    const draft = pane.querySelector("textarea");
    const writer = expressive && message && draft;
    pane.toggleAttribute("data-portrait", atBoard || !!writer);
    pane.toggleAttribute("data-writer", !!writer);
    const bounds = pane.getBoundingClientRect();
    const layout = writer
      ? grounded
        ? writerSpot(height, bounds, writer.getBoundingClientRect())
        : writingDock(height, bounds)
      : atBoard
        ? portraitDock(height, bounds)
        : dock(width, height, heading.getBoundingClientRect(), bounds, message);
    const writing = pane.matches(":focus-within");
    const hovering =
      matchMedia("(hover:hover)").matches &&
      pane.matches(
        ":has(a:hover,textarea:hover,input:hover,button:enabled:hover)",
      );
    const occupied = held || writing || hovering;
    availability = MathUtils.damp(availability, occupied ? 0 : 1, 10, dt);
    if (!occupied) cueTime += dt;
    const cues = pane.querySelectorAll<HTMLElement>("[data-cue]");
    const { reach, index } = cueAt(cueTime, cues.length);
    const item = cues[index];
    const link =
      atBoard && item?.tagName === "A" && item.dataset.cue !== "compose";
    const captionEnd = link
      ? item.querySelector("b")?.getBoundingClientRect().right
      : undefined;
    const rect = item?.getBoundingClientRect();
    const visible =
      rect &&
      rect.top >= bounds.top &&
      rect.bottom <= bounds.bottom &&
      layout.size >= 58;
    mark(!occupied && visible && reach > 0.69 ? item : null);

    // Only a fresh arrival at Contact approaches from the aperture. A
    // bookmarked form opens on the ground, with no invented source board.
    const enter = !source && !message && approach === undefined;
    const u = enter ? smooth(elapsed, 0.31, 1.91) : 1;
    const size = layout.size / (1 + 4.8 * (1 - u) ** 1.55);
    const destination = {
      panel: bounds,
      breath: articulated ? Math.sin(bodyTime * 1.62) : undefined,
      support: articulated && writer && !grounded ? 1 : 0,
      stance: grounded
        ? writer
          ? planted(layout)
          : u === 1 && (approach ?? 1) >= 1
            ? atRail(layout)
            : undefined
        : undefined,
      writingArm: articulated && writer ? 1 : 0,
      x:
        layout.x -
        (atBoard
          ? layout.size * 0.48
          : Math.min(width * 0.035, layout.size * 0.14)) *
          (1 - u),
      y: layout.y - 0.41 * layout.size * (1 - u),
      size,
      targetX:
        captionEnd !== undefined
          ? captionEnd + 12
          : rect
            ? rect.left + 9
            : layout.x,
      targetY: rect ? rect.top + 0.5 * rect.height : layout.y,
      reach:
        !(grounded && writer) && visible && (!atBoard || link)
          ? reach * availability
          : 0,
      stride: elapsed * 12.2,
      drive: enter
        ? smooth(elapsed, 0.34, 0.75) * (1 - smooth(elapsed, 1.42, 1.85))
        : 0,
      settle: enter
        ? smooth(elapsed, 1.65, 1.84) * (1 - smooth(elapsed, 1.84, 2.08))
        : 0,
      grip: message
        ? 0
        : approach === undefined
          ? smooth(u, 0.91, 1)
          : smooth(approach, 0.71, 0.94),
      air:
        approach === undefined || message
          ? 0
          : smooth(approach, 0.13, 0.44) * (1 - smooth(approach, 0.52, 0.77)),
      shadow: message && (!writer || grounded) ? 1 : 0,
      smile:
        atBoard && expressive
          ? greeting(grounded && source ? elapsed - 0.78 : elapsed, !!source)
          : 0,
      pen: writer
        ? ink(
            writer.getBoundingClientRect(),
            size,
            parseFloat(getComputedStyle(writer).paddingLeft),
            dt,
            isWriting(writer),
          )
        : undefined,
    };
    if (grounded) {
      // On a reversal, keep the last pair of measured endpoints. The
      // panel itself resizes before the next frame. Follow its final shape
      // only after it settles, without restarting the walk.
      if (!changed) walk = clamp(walk + (message ? dt : -dt), 0, walkDuration);
      if (message) {
        if (!deskPose || walk < 0.84 || elapsed > 0.69 || walk === walkDuration)
          deskPose = destination;
      } else if (!boardPose || walk > 1.35 || elapsed > 0.69 || walk === 0)
        boardPose = destination;
      frame =
        boardPose && deskPose
          ? walkBetween(boardPose, deskPose, walk)
          : destination;
    } else
      frame = !source
        ? destination
        : portraitModel
          ? articulated
            ? railTransfer(source, destination, elapsed, atBoard)
            : portraitJump(source, destination, elapsed, atBoard)
          : jump(source, destination, elapsed);

    if (portraitModel) {
      frame = { ...frame, panel: atBoard || writer ? bounds : undefined };
      return frame;
    }
    // Fingers curl in front of the DOM glass, in sync with the 3D wrist.
    const grip = root.querySelector<HTMLElement>("[data-grip]");
    if (
      grip &&
      (frame.grip > 0 ||
        changed ||
        grip.style.getPropertyValue("--hold") !== "0")
    ) {
      const s = grip.style;
      s.setProperty("--hand-size", frame.size + "px");
      s.setProperty("--hand-x", frame.x + frame.size * 0.273 + "px");
      s.setProperty("--hand-y", frame.y - frame.size * 0.505 + "px");
      s.setProperty("--hold", String(smooth(frame.grip, 0.83, 1)));
    }
    return frame;
  };
}
