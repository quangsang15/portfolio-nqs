import { expect, it } from "vitest";
import { frame, localizedPath } from "./journey";
import { words } from "./copy";

it("clamps overscroll and gives each end one visible chapter", () => {
  expect(frame(-1, 800)).toEqual({
    progress: 0,
    about: false,
    intro: 1,
    details: 0,
  });
  expect(frame(825, 800)).toEqual({
    progress: 1,
    about: true,
    intro: 0,
    details: 1,
  });
  expect(frame(0, 0).progress).toBe(0);
});

it("follows a resized journey in either direction", () => {
  expect(frame(470, 1000)).toEqual(frame(235, 500));
  expect(frame(325, 500).details).toBeGreaterThan(frame(235, 500).details);
  expect(frame(200, 500).about).toBe(false);
  expect(frame(300, 500).about).toBe(true);
});

it("keeps the same chapter and query across locales", () => {
  expect(localizedPath("vi", "?sample=1", true)).toBe("/vi?sample=1#about");
  expect(localizedPath("en", "", false)).toBe("/en");
  expect(Object.keys(words.en)).toEqual(Object.keys(words.vi));
  expect(Object.values(words.vi).every(Boolean)).toBe(true);
});
