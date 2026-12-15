import { Component, type ReactNode } from "react";

interface CanvasErrorBoundaryProps {
  children: ReactNode;
  /** Rendered instead of the children once an error is caught. */
  fallback?: ReactNode;
  /** Called exactly once with the caught error (e.g. to enable fallback). */
  onError?: (error: Error) => void;
}

interface CanvasErrorBoundaryState {
  hasError: boolean;
}

/**
 * Boundary for the lazily imported canvas subtree. A rejected chunk import
 * (React.lazy surfaces it as a render error) or a renderer/scene
 * initialisation exception thrown during render would otherwise unmount the
 * whole React root, taking every content section with it. Catching here lets
 * the parent switch to the stacked, directly readable fallback instead.
 */
export class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  CanvasErrorBoundaryState
> {
  state: CanvasErrorBoundaryState = { hasError: false };

  private notified = false;

  // React passes the caught error here; only the state change is needed.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  static getDerivedStateFromError(_error: Error): CanvasErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    if (this.notified) return;
    this.notified = true;
    this.props.onError?.(error);
  }

  render(): ReactNode {
    return this.state.hasError
      ? (this.props.fallback ?? null)
      : this.props.children;
  }
}
