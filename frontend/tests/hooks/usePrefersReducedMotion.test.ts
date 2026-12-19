import { describe, expect, it, vi } from "vitest";
import {
  shouldUseFallback,
  subscribeToMotionPreference,
} from "../../src/hooks/usePrefersReducedMotion";

describe("motion choice", () => {
  it("defaults to fallback, allows opt-in, and returns to fallback on reset", () => {
    expect(shouldUseFallback(true, false, true)).toBe(true);
    expect(shouldUseFallback(true, true, true)).toBe(false);
    expect(shouldUseFallback(true, false, true)).toBe(true);
    expect(shouldUseFallback(false, false, true)).toBe(false);
  });

  it("never bypasses a graphics failure, even after opt-in", () => {
    expect(shouldUseFallback(true, true, false)).toBe(true);
    expect(shouldUseFallback(false, false, false)).toBe(true);
  });

  it("forwards preference changes and removes the same listener on cleanup", () => {
    let listener: ((event: MediaQueryListEvent) => void) | undefined;
    const query = {
      addEventListener: vi.fn((_type, handler) => {
        listener = handler;
      }),
      removeEventListener: vi.fn(),
    } as unknown as MediaQueryList;
    const onChange = vi.fn();
    const cleanup = subscribeToMotionPreference(query, onChange);
    listener?.({ matches: true } as MediaQueryListEvent);
    expect(onChange).toHaveBeenCalledWith(true);
    cleanup();
    expect(query.removeEventListener).toHaveBeenCalledWith("change", listener);
  });
});
