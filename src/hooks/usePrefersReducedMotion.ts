import { useEffect, useState } from "react";

export function subscribeToMotionPreference(
  query: MediaQueryList,
  onChange: (reduced: boolean) => void,
): () => void {
  const listener = (event: MediaQueryListEvent) => onChange(event.matches);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function useMotionPreference() {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [optedIn, setOptedIn] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Synchronize changes that occurred between rendering and subscribing.
    setReduced(query.matches);
    return subscribeToMotionPreference(query, (matches) => {
      setReduced(matches);
      setOptedIn(false);
    });
  }, []);

  return { reduced, optedIn, setOptedIn };
}

export function shouldUseFallback(
  reduced: boolean,
  optedIn: boolean,
  graphicsAvailable: boolean,
): boolean {
  return !graphicsAvailable || (reduced && !optedIn);
}

/** One-time WebGL2 capability probe used to select the accessible fallback. */
export function hasWebgl2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return canvas.getContext("webgl2") !== null;
  } catch {
    return false;
  }
}
