import { describe, expect, it, vi } from "vitest";
import { captureLayoutAnchor, restoreLayoutAnchor } from "./motionFocus";
describe("layout changes when motion is toggled", () => {
  it("keeps the visible work section at the same viewport position", () => {
    let top = -80;
    const work = { getBoundingClientRect: () => ({ top, bottom: top + 1000 }) };
    const anchor = captureLayoutAnchor([work], 100);
    top = -2400;
    const scroll = vi.fn();
    restoreLayoutAnchor(anchor, scroll);
    expect(scroll).toHaveBeenCalledWith(-2320);
  });
  it("does not scroll when no content section intersects the viewport", () => {
    const scroll = vi.fn();
    const anchor = captureLayoutAnchor(
      [{ getBoundingClientRect: () => ({ top: 400, bottom: 900 }) }],
      100,
    );
    restoreLayoutAnchor(anchor, scroll);
    expect(scroll).not.toHaveBeenCalled();
  });
});
