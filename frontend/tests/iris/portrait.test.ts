import { it, expect } from "vitest";
import { portraitDock, portraitJump, type Guide } from "../../src/iris/guide";

it.each([
  [1366, 768, 848, 244, 437, 326],
  [390, 844, 113, 363, 261, 271],
  [320, 568, 93, 197, 214, 255],
  [844, 390, 439, 93, 371, 227],
])(
  "fits the shoulder line and gripping wrist on the actual upper lip at %ipx",
  (w, h, left, top, width, height) => {
    const board = {
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    };
    const { x, y, size } = portraitDock(h, board);
    expect(y - size * 0.717).toBeCloseTo(top);
    expect(y - size).toBeGreaterThan(0);
    expect(y).toBeLessThan(board.bottom);
    expect(x - 0.183 * size).toBeGreaterThan(left + 4);
    expect(x + 0.245 * size).toBeLessThan(Math.min(w, board.right));
  },
);

const board: Guide = {
  x: 965,
  y: 556,
  size: 432,
  drive: 0,
  stride: 0,
  grip: 1,
  settle: 0,
  reach: 1,
  targetX: 979,
  targetY: 294,
  air: 0,
  shadow: 0,
};
const form: Guide = {
  ...board,
  x: 712,
  y: 580,
  size: 292,
  grip: 0,
  reach: 0,
  shadow: 1,
  targetX: 886,
  targetY: 378,
};
it("leaves a live pointing pose, crosses in both directions and accepts a midair change of mind", () => {
  for (const back of [false, true]) {
    const from = back ? form : board,
      to = back ? board : form;
    let last = from;
    for (let i = 0; i <= 75; i++) {
      const step = portraitJump(from, to, i / 60, back);
      if (!i) expect(step).toEqual(from);
      expect(Math.hypot(step.x - last.x, step.y - last.y)).toBeLessThan(23);
      expect(Math.abs(step.size - last.size)).toBeLessThan(12);
      expect(portraitJump(step, from, 0, !back)).toEqual(step);
      last = step;
    }
    expect(last).toEqual(to);
  }
});
