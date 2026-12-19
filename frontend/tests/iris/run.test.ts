import { describe, it, expect } from "vitest";
import { createRun, type RunState } from "../../src/iris/run";
import { trail } from "../../src/iris/journey";

function clock() {
  const updates: RunState[] = [];
  const run = createRun(0, (state) => updates.push(state));
  return { run, updates, at: (now: number) => run.sample(now, trail) };
}

describe("Witness on the timeline", () => {
  it("uses a slow continuous leg and publishes the next article only on arrival", () => {
    const { run, at, updates } = clock();
    run.reset(0, true, 0);
    at(trail[0].dwell);
    const halfway = at(trail[0].dwell + 1225);
    expect(halfway.position).toBeCloseTo(0.5);
    expect(halfway.fast).toBe(false);
    expect(updates.at(-1)).toMatchObject({
      index: 0,
      target: 1,
      travelling: true,
    });
    expect(at(trail[0].dwell + 2450).position).toBe(1);
    expect(updates.at(-1)).toMatchObject({ index: 1, travelling: false });
  });

  it("reverses from the visible position and honours only the last destination", () => {
    const { run, at, updates } = clock();
    run.choose(8, 0);
    // The router may observe the same click on a later frame.
    run.choose(8, 150);
    const outbound = at(430);
    expect(outbound.position).toBeGreaterThan(3);
    expect(outbound.fast).toBe(true);
    expect(outbound.position).toBeGreaterThan(2);
    run.choose(1, 430);
    expect(at(430).position).toBe(outbound.position);
    const returning = at(690);
    expect(returning.position).toBeLessThan(outbound.position);
    run.choose(6, 690);
    expect(at(690).position).toBe(returning.position);
    expect(at(690 + 970).position).toBeLessThan(6);
    expect(at(690 + 980).position).toBe(6);
    expect(at(40000).position).toBe(6);
    expect(updates.filter((s) => !s.travelling).map((s) => s.index)).toEqual([
      6,
    ]);
  });

  it("pauses the pose and clock, then finishes the unspent part", () => {
    const { run, at } = clock();
    run.choose(5, 0);
    const before = at(350);
    run.pause();
    expect(at(10000)).toEqual(before);
    run.toggle(10000, trail.length);
    expect(at(10600).position).toBeLessThan(5);
    expect(at(10630).position).toBe(5);
  });

  it("walks every stop, waits at the last and returns along the same rail on replay", () => {
    const { run, at, updates } = clock();
    run.reset(0, true, 0);
    const last = trail.length - 1;
    let now = 0;
    for (let i = 0; i < last; i++) {
      now += trail[i].dwell;
      at(now);
      now += 2450;
      expect(at(now).position).toBe(i + 1);
    }
    expect(updates.at(-1)?.playing).toBe(false);
    expect(at(now + 5000).position).toBe(last);
    run.toggle(now + 5000, trail.length);
    expect(at(now + 5490).position).toBeCloseTo(last / 2);
    expect(at(now + 5980).position).toBe(0);
    expect(updates.at(-1)?.playing).toBe(true);
  });
});
