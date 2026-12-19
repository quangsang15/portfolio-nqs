import { it, expect } from "vitest";
import { cueAt, dock, jump } from "../../src/iris/guide";

function box(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
  };
}

it("gives each actual control one separate hold and retracts between them", () => {
  const github = cueAt(2.9, 3);
  const linkedin = cueAt(5, 3);
  const compose = cueAt(7.2, 3);
  expect([github, linkedin, compose]).toEqual(
    [0, 1, 2].map((index) => ({ index, reach: 1 })),
  );
  for (const t of [1, 4.14, 6.2, 8.4, 38]) expect(cueAt(t, 3).reach).toBe(0);
  expect(cueAt(2.9, 1).reach).toBe(1);
  expect(cueAt(5, 1).reach).toBe(0);
});

it.each([
  [1366, 768, 554, 848, 213, 326, 206, 340],
  [844, 390, 286, 439, 78, 227, 87, 208],
  [390, 844, 0, 113, 363, 271, 412, 318],
  [320, 568, 0, 93, 197, 255, 240, 251],
  [768, 1024, 0, 223, 440, 260, 555, 331],
])(
  "holds the actual left edge, then drops clear of the form at %ipx",
  (width, height, right, left, top, h, formTop, formH) => {
    const heading = box(0, 70, right, 80);
    const start = dock(
      width,
      height,
      heading,
      box(left, top, width - left, h),
      false,
    );
    const end = dock(
      width,
      height,
      heading,
      box(left, formTop, width - left, formH),
      true,
    );
    expect(start.x + 0.273 * start.size).toBeCloseTo(left);
    expect(start.y - 0.505 * start.size).toBeGreaterThan(top);
    expect(start.y - 0.505 * start.size).toBeLessThan(top + h);
    for (const stage of [start, end]) {
      expect(stage.size).toBeGreaterThan(100);
      expect(stage.x - stage.size * 0.21).toBeGreaterThan(right);
    }
    expect(end.x + 0.45 * end.size).toBeLessThan(left);
    expect(end.y - start.y).toBeGreaterThan(43);
  },
);

const held = {
  x: 784,
  y: 466,
  size: 236,
  reach: 0.92,
  targetX: 886,
  targetY: 264,
  stride: 39,
  drive: 0,
  settle: 0,
  grip: 1,
  air: 0,
  shadow: 0,
};
const landed = {
  ...held,
  x: 712,
  y: 580,
  size: 292,
  reach: 0,
  targetY: 378,
  grip: 0,
  shadow: 1,
};

it("carries the current pose through takeoff, impact and a midair reversal", () => {
  expect(jump(held, landed, 0)).toEqual(held);
  expect(jump(held, landed, 0.19)).toMatchObject({
    x: held.x,
    y: held.y,
    grip: 0,
  });
  const mid = jump(held, landed, 0.44);
  expect(mid.y).toBeLessThan(held.y);
  expect(mid.air).toBeGreaterThan(0.8);
  expect(mid.shadow).toBe(0);
  expect(jump(held, landed, 0.98).shadow).toBe(1);
  expect(jump(mid, held, 0)).toEqual(mid);
  expect(jump(mid, held, 1.22)).toEqual(held);
  expect(jump(held, landed, 0.98).settle).toBeGreaterThan(0.6);
  expect(jump(held, landed, 1.22)).toEqual(landed);
});

it("does not replay the distant entrance on either leg", () => {
  for (const [a, b] of [
    [held, landed],
    [landed, held],
  ]) {
    let previous = a;
    for (let i = 1; i <= 80; i++) {
      const next = jump(a, b, i / 60);
      expect(next.size).toBeGreaterThanOrEqual(held.size);
      expect(Math.hypot(next.x - previous.x, next.y - previous.y)).toBeLessThan(
        13,
      );
      previous = next;
    }
  }
});
