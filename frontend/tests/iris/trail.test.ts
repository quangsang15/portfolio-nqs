import { it, expect } from "vitest";
import { makeTrail, trailPosition, trailIndex } from "../../src/iris/trail";
import { readPage, readStop, trail } from "../../src/iris/journey";
import { journal } from "../../src/iris/copy";

it("indexes every milestone, including the two August entries, in both languages", () => {
  const slugs = trail.map((s) => s.slug);
  expect(makeTrail(journal.en.phases).map((s) => s.slug)).toEqual(slugs);
  expect(new Set(slugs).size).toBe(trail.length);
  for (const { phase, slug } of trail) {
    expect(readPage("#journey/" + slug)).toBe(phase);
    expect(readStop("#journey/" + slug).depth).toBe(8);
  }
  expect(readStop("#journey/tools-99").depth).toBe(0);
});
it("allows extra phases and events without changing hit testing", () => {
  const more = makeTrail([
    ...journal.vi.phases,
    {
      id: "example",
      title: "Test",
      events: [
        ["1", "a"],
        ["2", "b"],
      ],
    },
  ]);
  expect(more).toHaveLength(trail.length + 2);
  for (const n of [1, 3, more.length, 20])
    for (let i = 0; i < n; i++)
      expect(trailIndex(trailPosition(i, n), n)).toBe(i);
  expect(trailIndex(1, more.length)).toBe(more.length - 1);
});
