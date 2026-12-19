import { expect, it } from "vitest";
import { greeting, penMotion, writingDock } from "../../src/iris/writing";
import { portraitJump, type Guide } from "../../src/iris/guide";

it("greets once on entering or returning to the rail, never on a timer", () => {
  for (const returning of [true, false]) {
    const start = returning ? 0.94 : 1.73;
    expect(greeting(0, returning)).toBe(0);
    expect(greeting(start + 0.21, returning)).toBeGreaterThan(0);
    expect(greeting(start + 0.65, returning)).toBe(1);
    for (const elapsed of [start + 2, 10, 90, 500])
      expect(greeting(elapsed, returning)).toBe(0);
  }
});

it.each([
  [900, 894, 311, 461, 367, 60, 126],
  [844, 113, 412, 261, 318, 38, 110],
  [568, 93, 245, 214, 238, 38, 66],
  [390, 439, 75, 371, 227, 38, 48],
])(
  "keeps handwriting inside the margin without consulting text at %ipx height",
  (height, left, top, width, h, gutter, fieldHeight) => {
    const dock = writingDock(height, { left, top, width, height: h });
    const field = {
      left: left + 18,
      top: top + 88,
      width: width - 36,
      height: fieldHeight,
    };
    const pen = penMotion();
    const step = (typing: boolean) =>
      pen(field, dock.size, gutter, 1 / 60, typing);
    const rest = step(false);
    expect(step(false)).toEqual(rest);
    const strokes = Array.from({ length: 155 }, () => step(true));
    const xs = strokes.map((p) => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(18);
    for (const p of strokes) {
      expect(p.x).toBeLessThan(field.left + gutter - 4);
      expect(p.y).toBeGreaterThan(field.top);
      expect(p.y).toBeLessThan(field.top + field.height);
    }
    for (let i = 0; i < 20; i++) step(false);
    expect(step(false)).toEqual(rest);
  },
);

it("lets go of the pen before reaching back, even if interrupted", () => {
  const panel = { left: 822, top: 270, width: 433, height: 366 };
  const landing = writingDock(768, panel);
  const contact: Guide = {
    x: 935,
    y: 518,
    size: 430,
    drive: 0,
    reach: 0.9,
    grip: 1,
    settle: 0,
    air: 0,
    shadow: 0,
    stride: 0,
    targetX: 930,
    targetY: 305,
    smile: 0.4,
  };
  const pen = penMotion()(panel, landing.size, 55, 0.1, false);
  const message = { ...contact, ...landing, pen, grip: 0, smile: 0 };
  const approach = portraitJump(contact, message, 0.78, false);
  expect(approach.pen?.hold).toBeGreaterThan(0);
  expect(approach.pen?.hold).toBeLessThan(1);
  expect(portraitJump(approach, contact, 0, true)).toEqual(approach);
  expect(portraitJump(message, contact, 0.3, true).pen).toBeUndefined();
  expect(portraitJump(message, contact, 1.22, true)).toEqual(contact);
});
