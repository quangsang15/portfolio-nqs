import { describe, expect, it } from "vitest";
import {
  cameraPose,
  clamp01,
  coreReveal,
  easeInOutCubic,
  nodeRadius,
  revealAmount,
  slabTransform,
  strataLayout,
} from "./reveal";

describe("reveal mathematics", () => {
  it("clamps progress into the closed-to-open range", () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.5)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it("is reversible: reveal(0) is closed and reveal(1) is fully open", () => {
    expect(revealAmount(0)).toBe(0);
    expect(revealAmount(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5);
  });

  it("keeps the core hidden until the strata begin to open", () => {
    expect(coreReveal(0.2)).toBe(0);
    expect(coreReveal(1)).toBe(1);
    expect(nodeRadius(0)).toBeLessThan(nodeRadius(1));
  });

  it("separates slabs monotonically as the reveal advances", () => {
    const count = 16;
    const step = 0.36;
    const topClosed = slabTransform(count - 1, count, 0, step).y;
    const topOpen = slabTransform(count - 1, count, 1, step).y;
    const bottomClosed = slabTransform(0, count, 0, step).y;
    const bottomOpen = slabTransform(0, count, 1, step).y;
    expect(topOpen).toBeGreaterThan(topClosed);
    expect(bottomOpen).toBeLessThan(bottomClosed);
    expect(topOpen - bottomOpen).toBeGreaterThan(topClosed - bottomClosed);
  });

  it("moves the camera closer as progress advances, with pointer lean", () => {
    const start = cameraPose(0, { x: 0, y: 0 });
    const end = cameraPose(1, { x: 0, y: 0 });
    expect(end.position[2]).toBeLessThan(start.position[2]);
    const leaned = cameraPose(0, { x: 1, y: 0 });
    expect(leaned.position[0]).toBeGreaterThan(start.position[0]);
    const clamped = cameraPose(0, { x: 5, y: -5 });
    expect(Math.abs(clamped.position[0])).toBeLessThanOrEqual(
      Math.abs(leaned.position[0]) + 1e-9,
    );
  });

  it("generates a deterministic strata layout for a fixed seed", () => {
    const a = strataLayout(20261212, 16);
    const b = strataLayout(20261212, 16);
    const c = strataLayout(7, 16);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(a.filter((s) => s.isBrass)).toHaveLength(3);
  });
});
