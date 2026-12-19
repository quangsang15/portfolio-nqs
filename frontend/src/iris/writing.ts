// A pulse is only a timestamp. The animation has no access to text, selection,
// key codes, clipboard contents or the pointer. IME and touch use input too.
const edits = new WeakMap<HTMLTextAreaElement, number>();
export function noteInput(field: HTMLTextAreaElement) {
  edits.set(field, performance.now());
}
export function stopWriting(field: HTMLTextAreaElement) {
  edits.delete(field);
}

type Rect = Pick<DOMRect, "left" | "top" | "width" | "height">;
export type PenPose = {
  hold: number;
  down: number;
  x: number;
  y: number;
  angle: number;
  length: number;
  moving: boolean;
};

export function writingDock(height: number, pane: Rect) {
  // Only the leaning shoulders and head appear above the glass.
  const size = Math.min(
    height * 0.71,
    pane.width * 1.21,
    pane.left * 3.04,
    Math.max(164, (pane.top - 52) / 0.22),
  );
  return { size, x: pane.left + 0.103 * size, y: pane.top + 0.803 * size };
}

const limit = (n: number) => Math.max(0, Math.min(1, n));
const ease = (t: number) => t * t * (3 - 2 * t);

export function greeting(elapsed: number, returning: boolean) {
  // One greeting on catching the rail. No idle timer or repeated smiles.
  const t = elapsed - (returning ? 0.94 : 1.73);
  return ease(limit(t / 0.47)) * (1 - ease(limit((t - 1.03) / 0.75)));
}

export function penMotion() {
  let time = 0,
    pressure = 0;
  return (
    field: Rect,
    size: number,
    gutter: number,
    dt: number,
    editing: boolean,
  ) => {
    pressure = limit(pressure + (editing ? 7.8 : -4.3) * dt);
    const down = ease(pressure);
    time += dt * down;
    // Soft connected upstrokes and short return strokes, then a lifted reset.
    const phase = (time / 1.29) % 1;
    const u = Math.min(1, phase / 0.78);
    const sweep = ease(u) - ease(limit((phase - 0.78) / 0.22));
    const stroke = Math.PI * 2 * u * 2.7;
    const lift = Math.sin(Math.PI * limit((phase - 0.78) / 0.22));
    const scale = Math.min(1, size / 360, field.height / 90);
    const length = Math.min(size * 0.267, 108);
    const x =
      field.left +
      scale * 5 +
      (gutter - 16) * sweep * down +
      scale * (3.6 * Math.sin(stroke + 0.82) * down - 8 * (1 - down));
    const y =
      field.top +
      Math.min(field.height * 0.56, scale * 58) +
      scale *
        (down *
          (8.4 * Math.sin(stroke) +
            3 * Math.sin(stroke * 2 + 0.35) -
            14 * lift) -
          13 * (1 - down));
    return {
      x,
      y,
      down,
      hold: 1,
      length,
      angle: 0.779 + 0.161 * (1 - down) + down * 0.091 * Math.sin(stroke + 0.4),
      moving: pressure > 0,
    };
  };
}

export function isWriting(field: HTMLTextAreaElement) {
  return performance.now() - (edits.get(field) ?? -Infinity) < 245;
}
