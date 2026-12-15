/**
 * Shared in-page navigation facts and pure helpers.
 *
 * Single source of truth for section ids, sample-study card ids, and the
 * 3D work-node destinations: the canvas nodes, the DOM study links, and the
 * header links all derive from the tables below, so the count advertised in
 * copy cannot drift from the content that actually exists.
 */

export const MAIN_ID = "main";

export const SECTION_IDS = ["top", "work", "principles", "contact"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const WORK_KEYS = ["one", "two", "three"] as const;
export type WorkKey = (typeof WORK_KEYS)[number];

/** DOM id of each sample-study card, in WORK_KEYS order. */
export const WORK_STUDY_IDS = [
  "work-study-one",
  "work-study-two",
  "work-study-three",
] as const;

/** One 3D connection point per sample study — never more, never fewer. */
export const WORK_NODE_COUNT = WORK_STUDY_IDS.length;

const SCROLL_TARGET_IDS: ReadonlySet<string> = new Set([
  MAIN_ID,
  ...SECTION_IDS,
  ...WORK_STUDY_IDS,
]);

export function isScrollTargetId(
  value: string | null | undefined,
): value is string {
  return value !== null && value !== undefined && SCROLL_TARGET_IDS.has(value);
}

function stripHash(value: string): string {
  return value.startsWith("#") ? value.slice(1) : value;
}

/**
 * Normalise a location hash ("#work") or bare id ("work") to a scroll-target
 * id, or null when it does not name a section/study/main landmark on the page.
 */
export function scrollTargetIdFromHash(hash: string): string | null {
  const raw = stripHash(hash.trim());
  if (!raw) return null;
  const id = ((): string | null => {
    try {
      return decodeURIComponent(raw);
    } catch {
      return null;
    }
  })();
  if (id === null) return null;
  return SCROLL_TARGET_IDS.has(id) ? id : null;
}

/** Locale-prefixed path carrying a section hash, e.g. `/vi#work`. */
export function localizedHashPath(
  lang: string,
  idOrHash: string,
  search = "",
): string {
  return `/${lang}${search}#${stripHash(idOrHash)}`;
}

/** Navigate through the router, or revisit an already-current target. */
export function navigateToTarget(
  location: { pathname: string; search: string; hash: string },
  lang: string,
  id: string,
  navigate: (path: string) => void,
  scroll: (id: string) => void,
): void {
  if (location.pathname === `/${lang}` && location.hash === `#${id}`) {
    scroll(id);
  } else {
    navigate(localizedHashPath(lang, id, location.search));
  }
}

/** Canvas node index → the sample-study card it selects. */
export function workStudyIdForIndex(index: number): string | null {
  return WORK_STUDY_IDS[index] ?? null;
}

export type ScrollIntent =
  | { type: "section"; id: string }
  | { type: "restore"; y: number }
  | { type: "none" };

/** Carry a scroll offset only on the navigation initiated by a locale switch. */
export function localeSwitchState(scrollY: number) {
  return { localeSwitchScrollY: scrollY };
}

/** Restore a locale switch on PUSH; direct loads and history follow the hash. */
export function scrollIntentFor(input: {
  hash: string;
  navigationType: "POP" | "PUSH" | "REPLACE";
  state: unknown;
}): ScrollIntent {
  if (
    input.navigationType === "PUSH" &&
    input.state !== null &&
    typeof input.state === "object" &&
    "localeSwitchScrollY" in input.state
  ) {
    const y = input.state.localeSwitchScrollY;
    if (typeof y === "number" && Number.isFinite(y) && y >= 0) {
      return { type: "restore", y };
    }
  }
  const id = scrollTargetIdFromHash(input.hash);
  return id ? { type: "section", id } : { type: "none" };
}

export interface ScrollTargetLike {
  scrollIntoView(options?: {
    behavior?: ScrollBehavior;
    block?: ScrollLogicalPosition;
  }): void;
  focus?(options?: { preventScroll?: boolean }): void;
}

export interface ScrollDocumentLike {
  getElementById(id: string): ScrollTargetLike | null;
}

export function documentPrefersReducedMotion(
  view: {
    matchMedia(query: string): { matches: boolean };
  } | null = typeof window !== "undefined" ? window : null,
): boolean {
  try {
    return (
      view?.matchMedia("(prefers-reduced-motion: reduce)").matches ?? false
    );
  } catch {
    return false;
  }
}

/**
 * Scroll (and move keyboard focus) to a known in-page target. Returns false
 * without touching the DOM when the id is unknown or the element is absent,
 * so callers can fall back safely. Smooth scrolling is suppressed under
 * prefers-reduced-motion, matching the CSS media query in index.css.
 */
export function scrollToTargetId(
  id: string,
  options?: {
    documentLike?: ScrollDocumentLike;
    prefersReducedMotion?: boolean;
    focus?: boolean;
  },
): boolean {
  if (!SCROLL_TARGET_IDS.has(id)) return false;
  const doc =
    options?.documentLike ??
    (typeof document !== "undefined" ? document : null);
  const element = doc?.getElementById(id);
  if (!element) return false;
  const reduced =
    options?.prefersReducedMotion ?? documentPrefersReducedMotion();
  element.scrollIntoView({
    behavior: reduced ? "auto" : "smooth",
    block: "start",
  });
  if (options?.focus !== false) {
    element.focus?.({ preventScroll: true });
  }
  return true;
}
