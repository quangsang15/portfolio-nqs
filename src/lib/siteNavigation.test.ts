import { describe, expect, it, vi } from "vitest";
import {
  SECTION_IDS,
  WORK_NODE_COUNT,
  WORK_STUDY_IDS,
  isScrollTargetId,
  localizedHashPath,
  scrollIntentFor,
  scrollTargetIdFromHash,
  scrollToTargetId,
  workStudyIdForIndex,
  type ScrollDocumentLike,
  type ScrollTargetLike,
} from "./siteNavigation";

describe("scroll target ids", () => {
  it("accepts every section, the main landmark and each study card", () => {
    expect(scrollTargetIdFromHash("#top")).toBe("top");
    expect(scrollTargetIdFromHash("#work")).toBe("work");
    expect(scrollTargetIdFromHash("#principles")).toBe("principles");
    expect(scrollTargetIdFromHash("#contact")).toBe("contact");
    expect(scrollTargetIdFromHash("#main")).toBe("main");
    expect(scrollTargetIdFromHash("#work-study-one")).toBe("work-study-one");
    expect(scrollTargetIdFromHash("#work-study-two")).toBe("work-study-two");
    expect(scrollTargetIdFromHash("#work-study-three")).toBe(
      "work-study-three",
    );
    for (const id of SECTION_IDS) {
      expect(isScrollTargetId(id)).toBe(true);
    }
  });

  it("accepts bare ids as well as hashes", () => {
    expect(scrollTargetIdFromHash("work")).toBe("work");
  });

  it("rejects empty, unknown and differently-cased hashes", () => {
    expect(scrollTargetIdFromHash("")).toBeNull();
    expect(scrollTargetIdFromHash("#")).toBeNull();
    expect(scrollTargetIdFromHash("#nope")).toBeNull();
    expect(scrollTargetIdFromHash("#WORK")).toBeNull();
    expect(scrollTargetIdFromHash("#work-study-four")).toBeNull();
    expect(isScrollTargetId("work-study-four")).toBe(false);
    expect(isScrollTargetId(null)).toBe(false);
    expect(isScrollTargetId(undefined)).toBe(false);
  });
});

describe("scroll intent", () => {
  it("restores a locale switch even with a valid old hash", () => {
    expect(
      scrollIntentFor({
        hash: "#top",
        navigationType: "PUSH",
        state: { localeSwitchScrollY: 1200.5 },
      }),
    ).toEqual({ type: "restore", y: 1200.5 });
  });

  it("follows hashes for direct and history navigation, even with old state", () => {
    for (const navigationType of ["POP", "REPLACE"] as const) {
      expect(
        scrollIntentFor({
          hash: "#work",
          navigationType,
          state: { localeSwitchScrollY: 1200 },
        }),
      ).toEqual({ type: "section", id: "work" });
    }
  });

  it("ignores invalid offsets and falls back to the hash", () => {
    for (const y of [-5, NaN, Infinity, "1200"]) {
      expect(
        scrollIntentFor({
          hash: "#work",
          navigationType: "PUSH",
          state: { localeSwitchScrollY: y },
        }),
      ).toEqual({ type: "section", id: "work" });
    }
    expect(
      scrollIntentFor({ hash: "", navigationType: "POP", state: null }),
    ).toEqual({ type: "none" });
  });
});

describe("work node destinations", () => {
  it("provides exactly one destination per sample study", () => {
    expect(WORK_NODE_COUNT).toBe(3);
    expect(WORK_STUDY_IDS).toHaveLength(3);
    expect(new Set(WORK_STUDY_IDS).size).toBe(3);
    expect(workStudyIdForIndex(0)).toBe("work-study-one");
    expect(workStudyIdForIndex(1)).toBe("work-study-two");
    expect(workStudyIdForIndex(2)).toBe("work-study-three");
  });

  it("returns null for out-of-range node indexes", () => {
    expect(workStudyIdForIndex(3)).toBeNull();
    expect(workStudyIdForIndex(-1)).toBeNull();
  });
});

describe("localizedHashPath", () => {
  it("builds locale-prefixed hash paths with or without a leading #", () => {
    expect(localizedHashPath("vi", "work")).toBe("/vi#work");
    expect(localizedHashPath("en", "#work-study-two")).toBe(
      "/en#work-study-two",
    );
  });
});

describe("scrollToTargetId", () => {
  function fakeDocument(element: ScrollTargetLike | null) {
    const getElementById = vi.fn((id: string) =>
      id === "work" ? element : null,
    );
    return {
      doc: { getElementById } as unknown as ScrollDocumentLike,
      getElementById,
    };
  }

  it("smooth-scrolls and focuses a known target by default", () => {
    const element: ScrollTargetLike = {
      scrollIntoView: vi.fn(),
      focus: vi.fn(),
    };
    const { doc } = fakeDocument(element);
    expect(scrollToTargetId("work", { documentLike: doc })).toBe(true);
    expect(element.scrollIntoView).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "start",
    });
    expect(element.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("uses instant scrolling under reduced motion and can skip focus", () => {
    const element: ScrollTargetLike = {
      scrollIntoView: vi.fn(),
      focus: vi.fn(),
    };
    const { doc } = fakeDocument(element);
    expect(
      scrollToTargetId("work", {
        documentLike: doc,
        prefersReducedMotion: true,
        focus: false,
      }),
    ).toBe(true);
    expect(element.scrollIntoView).toHaveBeenCalledWith({
      behavior: "auto",
      block: "start",
    });
    expect(element.focus).not.toHaveBeenCalled();
  });

  it("returns false for unknown ids without querying the document", () => {
    const { doc, getElementById } = fakeDocument(null);
    expect(scrollToTargetId("nope", { documentLike: doc })).toBe(false);
    expect(getElementById).not.toHaveBeenCalled();
  });

  it("returns false when the target element is absent", () => {
    const { doc } = fakeDocument(null);
    expect(scrollToTargetId("work", { documentLike: doc })).toBe(false);
  });
});
