import { it, expect } from "vitest";
import { railTransfer } from "../../src/iris/transfer";
import type { Guide } from "../../src/iris/guide";
const rail: Guide = {
  x: 1004,
  y: 629,
  size: 446,
  panel: {
    left: 894,
    top: 309,
    right: 1355,
    bottom: 645,
    width: 461,
    height: 336,
  },
  reach: 0.9,
  stride: 0,
  drive: 0,
  grip: 1,
  air: 0,
  settle: 0,
  shadow: 0,
  breath: 0.33,
  targetX: 1030,
  targetY: 350,
};
const desk: Guide = {
  ...rail,
  x: 951,
  y: 760,
  size: 558,
  reach: 0,
  grip: 0,
  support: 1,
  writingArm: 1,
  pen: {
    hold: 1,
    angle: 0.92,
    length: 108,
    x: 921,
    y: 480,
    down: 0,
    moving: false,
  },
};
it("loads the rail, clears the glass, then catches it before picking up the pen", () => {
  const pose = (t: number) => railTransfer(rail, desk, t, false);
  expect(pose(0.14).settle).toBeGreaterThan(0.5);
  expect(pose(0.14).grip).toBeGreaterThan(0.9);
  expect(pose(0.63).x + pose(0.63).size * 0.24).toBeLessThan(rail.panel!.left);
  expect(pose(0.63).air).toBeCloseTo(1);
  expect(pose(1.09).settle).toBeGreaterThan(0.7);
  expect(pose(1.09).support).toBeGreaterThan(0.75);
  expect(pose(1.09).writingArm).toBeGreaterThan(0);
  expect(pose(1.09).pen?.hold).toBe(0);
  expect(pose(1.32).pen?.hold).toBeGreaterThan(0.6);
  expect(pose(1.5)).toEqual(desk);
});
it.each([true, false])(
  "keeps pose and heading continuous on an interrupted jump, reverse %s",
  (back) => {
    const a = back ? desk : rail,
      b = back ? rail : desk;
    for (const at of [0, 0.16, 0.34, 0.55, 0.88, 1.3]) {
      let frame = railTransfer(a, b, at, back);
      const start = frame;
      expect(railTransfer(start, a, 0, !back)).toEqual(frame);
      for (let t = 1; t <= 90; t++) {
        const next = railTransfer(start, a, t / 60, !back);
        expect(Math.abs(next.x - frame.x)).toBeLessThan(18);
        expect(Math.abs(next.y - frame.y)).toBeLessThan(20);
        expect(Math.abs(next.size - frame.size)).toBeLessThan(13);
        expect(Math.abs((next.yaw ?? 0) - (frame.yaw ?? 0))).toBeLessThan(0.15);
        frame = next;
      }
      expect(frame).toEqual(a);
    }
  },
);
