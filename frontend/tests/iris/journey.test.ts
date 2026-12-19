import { expect, it } from "vitest";
import {
  chapters,
  projectForReturn,
  sectionOf,
  routeOrder,
  readPage,
  neighbour,
  dragged,
  localizedPath,
  opening,
  peelOrder,
  readStop,
  rotate,
} from "../../src/iris/journey";
import { words, journal } from "../../src/iris/copy";

it("round trips each side of every glass layer across locales", () => {
  chapters.forEach((chapter, depth) => {
    for (const wing of ["wave", "return"] as const) {
      const path = localizedPath("vi", "?sample=1", depth, wing);
      const hash = new URL(path, "https://example.com").hash;
      expect(path).toBe("/vi?sample=1" + hash);
      expect(readStop(hash)).toEqual({ depth, wing: depth ? wing : "wave" });
      expect(localizedPath("en", "", depth, wing)).toBe("/en" + hash);
      if (chapter !== "home") expect(hash).toContain("#" + chapter);
    }
  });
  expect(localizedPath("vi", "?sample=1", 1)).toBe("/vi?sample=1#style");
});
it("falls back to the opening on invalid links", () => {
  for (const hash of [
    "#unknown",
    "#home/return",
    "#about/other",
    "#iris/return/extra",
    "",
  ]) {
    expect(readStop(hash)).toEqual({ depth: 0, wing: "wave" });
  }
});
it("opens six more leaves per chapter with reversible stagger", () => {
  const leaves = Array.from({ length: 24 }, (_, i) => peelOrder(i));
  expect(new Set(leaves).size).toBe(24);
  expect(Math.max(...leaves)).toBe(23);
  for (let depth = 0; depth <= 4; depth++) {
    const opened = leaves.map((i) => opening(depth, i));
    expect(opened.filter((x) => x === 1)).toHaveLength(depth * 6);
    expect(opened.filter((x) => x === 0)).toHaveLength(24 - depth * 6);
  }
  expect(opening(0.45, 0)).toBeGreaterThan(opening(0.45, 5));
  expect(opening(0.55, 6)).toBe(0);
});
it("allows small touch jitter and bounds the orbit", () => {
  expect(dragged(3, -4)).toBe(false);
  expect(dragged(-5, 5)).toBe(true);
  expect(rotate({ yaw: 0, pitch: 0 }, -3, 8)).toEqual({
    yaw: -0.48,
    pitch: 0.16,
  });
});
it("offers the same destinations in each language", () => {
  expect(Object.keys(words.en)).toEqual(Object.keys(words.vi));
  expect(Object.keys(journal.en)).toEqual(Object.keys(journal.vi));
  for (const locale of ["vi", "en"] as const) {
    expect(journal[locale].labels.length).toBe(chapters.length);
    expect(Object.values(words[locale]).every(Boolean)).toBe(true);
    for (const key of ["cards", "topics", "milestones"] as const) {
      expect(journal[locale][key].length).toBe(key === "milestones" ? 4 : 3);
      for (const item of journal[locale][key])
        expect(item.every(Boolean)).toBe(true);
    }
  }
});
it("preserves each selected study, topic and milestone when switching language", () => {
  for (const depth of [3, 4, 5])
    for (let page = 0; page < (depth === 5 ? 4 : 3); page++) {
      const hash = new URL(
        localizedPath("vi", "", depth, "wave", page),
        "https://example.com",
      ).hash;
      expect(readPage(hash)).toBe(page);
      expect(readStop(hash).depth).toBe(depth);
      expect(localizedPath("en", "", depth, "wave", page)).toBe("/en" + hash);
    }
  expect(readStop("#full-stack").depth).toBe(2);
  expect(readStop("#iris/structure/nope").depth).toBe(0);
  expect(readStop("#constructor/x").depth).toBe(0);
});
it("follows the same six sections forwards and backwards without a project detour", () => {
  expect(routeOrder.map((i) => chapters[i])).toEqual([
    "home",
    "style",
    "journey",
    "projects",
    "connect",
    "message",
  ]);
  routeOrder.forEach((d, i) => {
    expect(neighbour(d, 1)).toBe(routeOrder[i + 1] ?? 0);
    expect(neighbour(d, -1)).toBe(routeOrder[i - 1] ?? 0);
    expect(sectionOf(d)).toBe(i);
  });
  for (const depth of [3, 4, 5, 9, 10]) {
    expect(sectionOf(depth)).toBe(3);
    expect(neighbour(depth, -1)).toBe(2);
    expect(neighbour(depth, 1)).toBe(6);
  }
});
it("keeps older bookmarks in the correct section", () => {
  expect(readStop("#about").depth).toBe(0);
  expect(readStop("#full-stack").depth).toBe(2);
  for (const hash of [
    "#timeline/input",
    "#architecture/webgl",
    "#iris/structure",
    "#iris/live",
  ]) {
    expect(sectionOf(readStop(hash).depth)).toBe(3);
    expect(readPage(hash)).toBeGreaterThanOrEqual(0);
  }
  expect(readStop("#connect").depth).toBe(6);
});
it("preserves the four 2026 periods, OpenStore and existing bookmarks across locales", () => {
  for (const hash of [
    "#style/light",
    "#style/motion",
    "#journey/foundations",
    "#journey/apps",
    "#journey/tools",
    "#journey/now",
    "#openstore",
    "#openstore/return",
    "#message",
  ]) {
    const { depth, wing } = readStop(hash);
    expect(localizedPath("en", "", depth, wing, readPage(hash))).toBe(
      "/en" + hash,
    );
  }
  expect(readStop("#journey/model").depth).toBe(0);
  expect(readStop("#journey/input").depth).toBe(0);
});

it("keeps all nine personal milestones in order and separate from the Iris process", () => {
  expect(readPage("#journey/now")).toBe(3);
  expect(readPage("#journey/apps")).toBe(1);
  expect(readStop("#openstore").depth).toBe(10);
  for (const locale of ["vi", "en"] as const) {
    const phases = journal[locale].phases;
    expect(phases.map((p) => p.events.length)).toEqual([2, 2, 3, 2]);
    const timeline = phases.flatMap(({ events }) =>
      events.map(([, event]) => event),
    );
    [
      "HTML",
      "JavaScript",
      "MusicPlayer",
      "React",
      "React",
      "AI",
      "TypeScript",
      "OpenStore",
      "PostgreSQL",
    ].forEach((term, i) => expect(timeline[i]).toContain(term));
    expect(timeline[3]).toContain("JavaScript");
    expect(timeline[8]).toContain("Node.js");
    expect(timeline.join(" ")).not.toContain("Iris");
  }
});

it("restores focus only when returning from a project detail view", () => {
  for (const hash of ["#openstore", "#openstore/return"]) {
    expect(projectForReturn(chapters[readStop(hash).depth], "projects")).toBe(
      "openstore",
    );
  }
  for (const hash of [
    "#iris/overview",
    "#iris/live",
    "#architecture/webgl",
    "#timeline/light",
    "#share",
  ]) {
    expect(projectForReturn(chapters[readStop(hash).depth], "projects")).toBe(
      "iris",
    );
  }
  for (const index of routeOrder) {
    expect(projectForReturn(chapters[index], "projects")).toBeNull();
    if (chapters[index] !== "projects")
      expect(projectForReturn("openstore", chapters[index])).toBeNull();
  }
});
