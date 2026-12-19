import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CanvasErrorBoundary } from "../../src/components/CanvasErrorBoundary";

/**
 * No DOM test environment is installed in this prototype, and React's legacy
 * server renderer does not honour error boundaries, so the boundary is
 * exercised at the unit level: its derived error state, its render output in
 * the healthy and error states, and its one-shot parent notification. In the
 * browser these are exactly the hooks React invokes when a lazy chunk import
 * rejects (surfacing as a render error) or a renderer/scene component throws
 * during initialisation; a live chunk-failure run remains part of the
 * independent browser retest.
 */

const healthyChild = createElement("p", null, "canvas-ok");
const fallbackChild = createElement("div", null, "fallback-content");

describe("CanvasErrorBoundary", () => {
  it("switches to the error state via getDerivedStateFromError", () => {
    expect(
      CanvasErrorBoundary.getDerivedStateFromError(new Error("boom")),
    ).toEqual({ hasError: true });
  });

  it("renders its children while healthy", () => {
    const boundary = new CanvasErrorBoundary({ children: healthyChild });
    expect(boundary.state).toEqual({ hasError: false });
    expect(boundary.render()).toBe(healthyChild);
  });

  it("renders the fallback instead of the children once in the error state", () => {
    const boundary = new CanvasErrorBoundary({
      children: healthyChild,
      fallback: fallbackChild,
    });
    boundary.state = CanvasErrorBoundary.getDerivedStateFromError(
      new Error("renderer init failed"),
    );
    expect(boundary.render()).toBe(fallbackChild);
  });

  it("renders nothing in the error state when no fallback is given", () => {
    const boundary = new CanvasErrorBoundary({ children: healthyChild });
    boundary.state = CanvasErrorBoundary.getDerivedStateFromError(
      new Error("chunk load failed"),
    );
    expect(boundary.render()).toBeNull();
  });

  it("notifies the parent exactly once from componentDidCatch", () => {
    const onError = vi.fn();
    const boundary = new CanvasErrorBoundary({
      children: healthyChild,
      onError,
    });
    const error = new Error("chunk load failed");
    boundary.componentDidCatch(error);
    boundary.componentDidCatch(error);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(error);
  });

  it("still server-renders healthy children unchanged", () => {
    const html = renderToString(
      createElement(CanvasErrorBoundary, null, healthyChild),
    );
    expect(html).toContain("canvas-ok");
  });
});
