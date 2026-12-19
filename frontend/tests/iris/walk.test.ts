import { expect, it } from "vitest";
import {
  atRail,
  walkBetween,
  writerSpot,
  planted,
  walkDuration,
} from "../../src/iris/walk";
import { portraitDock, type Guide } from "../../src/iris/guide";
import { penMotion } from "../../src/iris/writing";

function route(height = 900) {
  const board = {
    left: 894,
    top: 309,
    width: 461,
    height: 336,
    right: 1355,
    bottom: 645,
  };
  const editor = { left: 894, top: 312, width: 461, height: 366 };
  const field = { left: 924, top: 435, width: 400, height: 126 };
  const rail: Guide = {
    ...portraitDock(height, board),
    air: 0,
    drive: 0,
    reach: 1,
    settle: 0,
    grip: 1,
    targetX: 1015,
    targetY: 370,
    shadow: 0,
    stride: 0,
  };
  rail.stance = atRail(rail);
  const pos = writerSpot(height, editor, field);
  const desk: Guide = {
    ...rail,
    ...pos,
    grip: 0,
    reach: 0,
    support: 0,
    writingArm: 1,
    stance: planted(pos),
    pen: penMotion()(field, pos.size, 60, 0.016, false),
  };
  return { rail, desk, at: (t: number) => walkBetween(rail, desk, t) };
}

it("opens the fingers while still at the rail, walks down and picks up the pen only after planting both feet", () => {
  const { rail, desk, at } = route();
  expect(at(0)).toBe(rail);
  expect(at(0.15).stance!.fingers).toBeLessThan(0.2);
  expect(at(0.15).grip).toBeGreaterThan(0.8);
  expect(at(0.55).grip).toBe(0);
  expect(at(1.28).writingArm).toBe(0);
  expect(at(1.48).pen?.hold).toBe(0);
  expect(at(1.78).pen?.hold).toBeGreaterThan(0.9);
  expect(at(walkDuration)).toBe(desk);
  expect(desk.stance!.left.x).toBeLessThan(894 - 32);
  expect(desk.support).toBe(0);
});

it("keeps one sole planted throughout the shift with no airborne phase or re-grip at the desk", () => {
  const { rail, desk, at } = route();
  const start = atRail(rail),
    end = planted(desk);
  for (let i = 1; i < 192; i++) {
    const p = at(i / 100),
      s = p.stance!;
    expect(p.air).toBe(0);
    expect(p.support).toBe(0);
    expect(p.y).toBeGreaterThanOrEqual(rail.y - 0.01);
    expect(p.x).toBeGreaterThanOrEqual(desk.x - 1);
    if (i < 85) expect(s.left).toEqual(start.left);
    else {
      expect(s.right.x).toBeCloseTo(end.right.x);
      expect(s.right.y).toBeCloseTo(end.right.y);
    }
    if (i >= 40) expect(p.grip).toBe(0);
  }
});

it("reverses the same poses and controls in small increments from either side", () => {
  const { at } = route();
  for (const cut of [0.08, 0.41, 0.66, 0.84, 0.94, 1.23, 1.63, 1.84]) {
    let prev = at(cut);
    for (let i = 1; i <= Math.ceil(cut * 60); i++) {
      const p = at(cut - i / 60);
      expect(Math.hypot(p.x - prev.x, p.y - prev.y)).toBeLessThan(18);
      expect(Math.abs(p.grip - prev.grip)).toBeLessThan(0.1);
      expect(Math.abs((p.pen?.hold ?? 0) - (prev.pen?.hold ?? 0))).toBeLessThan(
        0.11,
      );
      prev = p;
    }
  }
});
