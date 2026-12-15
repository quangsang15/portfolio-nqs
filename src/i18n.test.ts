import { describe, expect, it } from "vitest";
import { resources } from "./i18n";

function flatten(
  value: unknown,
  prefix = "",
  out = new Set<string>(),
): Set<string> {
  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, prefix ? `${prefix}.${key}` : key, out);
    }
  } else {
    out.add(prefix);
  }
  return out;
}

describe("locale parity", () => {
  it("keeps EN and VI key sets identical", () => {
    const en = flatten(resources.en.translation);
    const vi = flatten(resources.vi.translation);
    expect([...vi].sort()).toEqual([...en].sort());
  });

  it("describes three connection points matching the three sample studies in both languages", () => {
    const en = resources.en.translation;
    const vi = resources.vi.translation;
    expect(en.intro.lead).toContain("three connection points");
    expect(en.intro.lead).not.toContain("five");
    expect(vi.intro.lead).toContain("ba điểm kết nối");
    expect(vi.intro.lead).not.toContain("năm điểm");
    // Exactly three studies exist; there is no fourth or fifth to point at.
    expect(Object.keys(en.work).sort()).toEqual(
      ["note", "one", "three", "title", "two", "eyebrow"].sort(),
    );
    expect(Object.keys(vi.work).sort()).toEqual(Object.keys(en.work).sort());
  });

  it("keeps the flagged unnatural Vietnamese phrasings out of the VI copy", () => {
    const viStrings: string[] = [];
    const collect = (value: unknown): void => {
      if (value !== null && typeof value === "object") {
        Object.values(value).forEach(collect);
      } else {
        viStrings.push(String(value));
      }
    };
    collect(resources.vi.translation);
    const joined = viStrings.join("\n");
    expect(joined).not.toContain("chỗ giữ chỗ");
    expect(joined).not.toContain("vẫn quét được");
    expect(joined).not.toContain("Điều việc mở lớp");
    // Vietnamese copy must actually carry Vietnamese diacritics.
    expect(joined).toMatch(/[àáâãèéêìíòóôõùúýđ]/u);
    expect(resources.vi.translation.work.note).toContain("trung tính");
  });

  it("has no empty strings in either locale", () => {
    const check = (value: unknown): void => {
      if (value !== null && typeof value === "object") {
        Object.values(value).forEach(check);
      } else {
        expect(String(value).trim().length).toBeGreaterThan(0);
      }
    };
    check(resources.en.translation);
    check(resources.vi.translation);
  });
});
