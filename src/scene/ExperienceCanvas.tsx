import { useEffect, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { SpectralScene, type ExperienceState } from "./SpectralScene";

interface ExperienceCanvasProps {
  state: RefObject<ExperienceState>;
  onContextLost: () => void;
  onSelectTarget: (id: string) => void;
}

/**
 * The single shared canvas for the whole experience. Pointer input is
 * written into the shared state ref here (the only pointer writer); the
 * scene reads it in useFrame through the camera/sculpture rigs.
 */
export function ExperienceCanvas({
  state,
  onContextLost,
  onSelectTarget,
}: ExperienceCanvasProps) {
  const lostRef = useRef(false);
  const contextLostListener = useRef<{
    element: HTMLElement;
    handler: (event: Event) => void;
  } | null>(null);

  // Remove the context-loss listener on unmount so repeated mount cycles
  // (fallback toggles, locale remounts) cannot accumulate stale handlers.
  useEffect(() => {
    return () => {
      const listener = contextLostListener.current;
      if (listener) {
        listener.element.removeEventListener(
          "webglcontextlost",
          listener.handler,
        );
        contextLostListener.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const current = state.current;
      if (!current) return;
      current.pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      current.pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [state]);

  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [-0.4, 1.7, 10.6], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      style={{ position: "fixed", inset: 0, zIndex: 0 }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
        const handler = (event: Event) => {
          event.preventDefault();
          if (!lostRef.current) {
            lostRef.current = true;
            onContextLost();
          }
        };
        gl.domElement.addEventListener("webglcontextlost", handler);
        contextLostListener.current = { element: gl.domElement, handler };
      }}
    >
      <SpectralScene state={state} onSelectTarget={onSelectTarget} />
    </Canvas>
  );
}
