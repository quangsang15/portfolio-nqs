/** Preserve a visible content section across the large stage height change. */
export interface LayoutAnchor {
  element: { getBoundingClientRect(): { top: number; bottom: number } };
  top: number;
}
export function captureLayoutAnchor(
  elements: LayoutAnchor["element"][],
  threshold: number,
): LayoutAnchor | null {
  const element = elements.find((item) => {
    const rect = item.getBoundingClientRect();
    return rect.top <= threshold && rect.bottom > threshold;
  });
  return element ? { element, top: element.getBoundingClientRect().top } : null;
}
export function restoreLayoutAnchor(
  anchor: LayoutAnchor | null,
  scrollBy: (delta: number) => void,
): void {
  if (anchor) scrollBy(anchor.element.getBoundingClientRect().top - anchor.top);
}
