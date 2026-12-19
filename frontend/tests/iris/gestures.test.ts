import { expect, it } from "vitest";
import {
  bank,
  travel,
  traceEnd,
  compareAt,
  ripple,
  glassModes,
} from "../../src/iris/gestures";
import { chapters } from "../../src/iris/journey";
it("maps each stage to a different interaction", () => {
  expect(new Set(glassModes).size).toBe(chapters.length);
  expect(bank("A15")).toBe("wave");
  expect(bank("B09")).toBe("return");
});
it("normalizes a pull on large and touch screens without treating vertical orbit as opening", () => {
  expect(travel(-220, 0, 1440)).toBe(1);
  expect(travel(115, 2, 360)).toBe(1);
  expect(travel(-40, 100, 390)).toBe(0);
  expect(travel(7, 0, 320)).toBeLessThan(0.1);
});
it("needs two different glass banks for a connection, in either order", () => {
  expect(traceEnd("wave", "wave")).toBeNull();
  expect(traceEnd("return", null)).toBeNull();
  expect(traceEnd(null, "return")).toBeNull();
  expect(traceEnd("wave", "return")).toBe("return");
  expect(traceEnd("return", "wave")).toBe("wave");
});
it("keeps comparison inside the viewport even when captured outside", () => {
  expect(compareAt(-100, 20, 360)).toBe(0);
  expect(compareAt(200, 20, 360)).toBe(0.5);
  expect(compareAt(400, 20, 360)).toBe(1);
});
it("staggered waves settle without changing the original camera pose", () => {
  for (const fromRight of [true, false]) {
    const peaks = new Set<number>();
    for (let i = 0; i < 24; i++) {
      expect(ripple(i, 0, fromRight)).toBe(0);
      expect(ripple(i, 1, fromRight)).toBeCloseTo(0);
      peaks.add(ripple(i, 0.35, fromRight));
    }
    expect(peaks.size).toBeGreaterThan(10);
  }
});
