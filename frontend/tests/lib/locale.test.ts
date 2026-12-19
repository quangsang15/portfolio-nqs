import { describe, expect, it } from "vitest";
import {
  LOCALE_STORAGE_KEY,
  localeFromPathname,
  readStoredLocale,
  rememberLocale,
  rootLocale,
  safeLocalStorage,
  type LocaleStorageLike,
} from "../../src/lib/locale";

function memoryStorage(initial?: Record<string, string>): LocaleStorageLike {
  const data = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

const throwingStorage: LocaleStorageLike = {
  getItem: () => {
    throw new Error("denied");
  },
  setItem: () => {
    throw new Error("denied");
  },
};

describe("stored locale preference", () => {
  it("reads back a remembered VI or EN preference", () => {
    const storage = memoryStorage();
    rememberLocale(storage, "vi");
    expect(readStoredLocale(storage)).toBe("vi");
    rememberLocale(storage, "en");
    expect(readStoredLocale(storage)).toBe("en");
    expect(
      readStoredLocale(memoryStorage({ [LOCALE_STORAGE_KEY]: "vi" })),
    ).toBe("vi");
  });

  it("ignores missing and invalid stored values", () => {
    expect(readStoredLocale(memoryStorage())).toBeNull();
    expect(
      readStoredLocale(memoryStorage({ [LOCALE_STORAGE_KEY]: "fr" })),
    ).toBeNull();
    expect(
      readStoredLocale(memoryStorage({ [LOCALE_STORAGE_KEY]: "vi-VN" })),
    ).toBeNull();
    expect(readStoredLocale(null)).toBeNull();
    expect(readStoredLocale(undefined)).toBeNull();
  });

  it("falls back to English for the root when storage throws or is absent", () => {
    expect(rootLocale(throwingStorage)).toBe("en");
    expect(rootLocale(null)).toBe("en");
    expect(() => rememberLocale(throwingStorage, "vi")).not.toThrow();
  });

  it("returns the remembered locale for the root redirect", () => {
    expect(rootLocale(memoryStorage({ [LOCALE_STORAGE_KEY]: "vi" }))).toBe(
      "vi",
    );
    expect(rootLocale(memoryStorage({ [LOCALE_STORAGE_KEY]: "en" }))).toBe(
      "en",
    );
  });

  it("has no window storage in the node test environment", () => {
    expect(safeLocalStorage()).toBeNull();
  });
});

describe("localeFromPathname", () => {
  it("recognises explicit locale URLs and rejects everything else", () => {
    expect(localeFromPathname("/vi")).toBe("vi");
    expect(localeFromPathname("/en")).toBe("en");
    expect(localeFromPathname("/vi/anything")).toBe("vi");
    expect(localeFromPathname("/")).toBeNull();
    expect(localeFromPathname("")).toBeNull();
    expect(localeFromPathname("/fr")).toBeNull();
  });
});
