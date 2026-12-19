import { describe, expect, it } from "vitest";
import i18n, { isLocale, SUPPORTED_LOCALES } from "../src/i18n";
import { journal, words } from "../src/iris/copy";

describe("i18n", () => {
  it("accepts only the supported locales", () => {
    expect(SUPPORTED_LOCALES).toEqual(["en", "vi"]);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("vi")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });

  it("registers the Iris bundle for both locales and keeps keys in parity", () => {
    expect(i18n.hasResourceBundle("en", "iris")).toBe(true);
    expect(i18n.hasResourceBundle("vi", "iris")).toBe(true);
    const en = i18n.getResourceBundle("en", "iris");
    const vi = i18n.getResourceBundle("vi", "iris");
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(journal.en).sort()).toEqual(
      Object.keys(journal.vi).sort(),
    );
    expect(Object.keys(words.en).sort()).toEqual(Object.keys(words.vi).sort());
  });

  it("keeps no empty strings in either locale", () => {
    const check = (value: unknown): void => {
      if (value !== null && typeof value === "object") {
        Object.values(value).forEach(check);
      } else if (typeof value === "string") {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    };
    [words.en, words.vi, journal.en, journal.vi].forEach(check);
  });

  it("does not ship the retired prototype copy", () => {
    expect(i18n.hasResourceBundle("en", "translation")).toBe(false);
    expect(i18n.hasResourceBundle("vi", "translation")).toBe(false);
  });
});
