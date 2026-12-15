import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { Raycaster, Vector2, type Mesh } from "three";
import { clamp, dragged, rotate, type Pose, type Wing } from "./journey";
import {
  bank,
  compareAt,
  holdMs,
  travel,
  traceEnd,
  type SceneMode,
} from "./gestures";

export type Controls = {
  turn: (dx: number) => void;
  reset: () => void;
  compare: (amount: number) => void;
};
type Press = {
  id: number;
  x: number;
  y: number;
  from: Pose;
  hit: Mesh | null;
  moved: boolean;
  latchX: number;
  latchY: number;
  section: number;
};

export function useGlassInput(
  meshes: Mesh[],
  controls: RefObject<Controls | null>,
  open: (wing: Wing) => void,

  mode: SceneMode,
  select: (index: number) => void,
) {
  const { gl, camera, invalidate } = useThree();
  const target = useRef({
    pose: { yaw: 0, pitch: 0 },
    cursor: new Vector2(),
    targets: new Map<Mesh, { x: number; y: number }>(),
    pull: 0,
    split: 0,
    mix: 0.42,
    step: -1,
    holdStart: 0,
    origin: null as Wing | null,
    joined: false,
    hovered: null as Mesh | null,
    held: null as Mesh | null,
  });
  const ray = useMemo(() => new Raycaster(), []);
  useEffect(() => {
    const canvas = gl.domElement;
    const aim = target.current;
    let press: Press | null = null;
    let timer = 0;
    function compare(amount: number) {
      aim.mix = clamp(amount);
      invalidate();
    }
    controls.current = {
      turn(dx) {
        aim.pose = rotate(aim.pose, dx, 0);
        invalidate();
      },
      compare,
      reset() {
        cancel();
        aim.pose = { yaw: 0, pitch: 0 };
        aim.mix = 0.42;
        invalidate();
      },
    };
    function pick(e: PointerEvent) {
      const box = canvas.getBoundingClientRect();
      aim.cursor.set(
        (2 * (e.clientX - box.left)) / box.width - 1,
        1 - (2 * (e.clientY - box.top)) / box.height,
      );
      // Give a sharp tip the same minimum touch area as a broader leaf.
      // These centres come from world-space vertices, never DOM rectangles.
      for (const [mesh, point] of aim.targets) {
        if (
          Math.hypot(
            point.x + box.left - e.clientX,
            point.y + box.top - e.clientY,
          ) < 30
        )
          return mesh;
      }
      ray.setFromCamera(aim.cursor, camera);
      return ray.intersectObjects(meshes, false).find((hit) => hit.point.y >= 0)
        ?.object as Mesh | undefined;
    }
    function highlight(hit: Mesh | null) {
      if (aim.hovered === hit) return;
      aim.hovered = hit;
    }
    function down(e: PointerEvent) {
      if (!e.isPrimary || e.button !== 0 || press) return;
      const hit = pick(e) ?? null;
      press = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        from: aim.pose,
        hit,
        moved: false,
        latchX: e.clientX,
        latchY: e.clientY,
        section:
          hit && bank(hit.name) === "wave" ? 0 : aim.cursor.y > -0.3 ? 1 : 2,
      };
      aim.held = hit;
      if ((mode === "scrub" || mode === "glide") && hit)
        aim.step = Math.floor(clamp((aim.cursor.x + 1) * 0.5, 0, 0.999) * 4);
      aim.pull = mode === "trace" ? 0 : 0.24;
      highlight(hit);
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = mode === "compare" ? "ew-resize" : "grabbing";
      if (mode === "trace" && hit) {
        aim.origin ??= bank(hit.name);
        aim.joined = !!traceEnd(aim.origin, bank(hit.name));
      }
      if (mode === "hold" && hit) {
        aim.holdStart = performance.now();
        timer = window.setTimeout(() => {
          if (!press || !aim.holdStart) return;
          cancel();
          open(bank(hit.name));
        }, holdMs);
      }
      invalidate();
    }
    function move(e: PointerEvent) {
      if (!e.isPrimary) return;
      if (press) {
        if (press.id !== e.pointerId) return;
        const dx = e.clientX - press.x,
          dy = e.clientY - press.y;
        press.moved ||= dragged(dx, dy);
        if ((mode === "glide" || mode === "scrub") && press.hit) {
          const box = canvas.getBoundingClientRect();
          aim.step = Math.floor(
            clamp((e.clientX - box.left) / box.width, 0, 0.999) * 4,
          );
          pick(e);
          aim.pull =
            mode === "glide"
              ? clamp((Math.abs(dx) / box.width) * 1.8, 0.15, 0.65)
              : 0.25;
        } else if (mode === "trace" && press.hit) {
          // Once connected, the wing moves away from the pointer. Keep the
          // contact until the user deliberately drags away from the endpoint.
          if (
            aim.joined &&
            Math.hypot(press.latchX - e.clientX, press.latchY - e.clientY) < 36
          )
            return;
          const over = pick(e) ?? null;
          highlight(over);
          aim.joined = !!traceEnd(aim.origin, over ? bank(over.name) : null);
          if (aim.joined) {
            press.latchX = e.clientX;
            press.latchY = e.clientY;
          }
        } else if (press.moved) {
          const x = dx / canvas.clientWidth,
            y = dy / canvas.clientHeight;
          if (mode === "compare" && press.hit) {
            const rect = canvas.getBoundingClientRect();
            compare(compareAt(e.clientX, rect.left, rect.width));
          } else if (
            mode === "pull" &&
            press.hit &&
            Math.abs(dx) > Math.abs(dy)
          ) {
            aim.split = travel(dx, dy, canvas.clientWidth);
            aim.pull = aim.split * 0.65;
          } else {
            if (aim.holdStart && Math.hypot(dx, dy) < 23) return;
            aim.holdStart = 0;
            aim.split = 0;
            aim.pose = rotate(press.from, x, y);
            aim.pull = clamp(0.3 + Math.hypot(x, y) * 3);
          }
        }
      } else if (e.pointerType !== "touch") {
        highlight(pick(e) ?? null);
        canvas.style.cursor =
          mode === "compare" && aim.hovered
            ? "ew-resize"
            : !aim.hovered
              ? "grab"
              : mode === "orbit"
                ? "grab"
                : mode === "pull" || mode === "scrub" || mode === "glide"
                  ? "ew-resize"
                  : mode === "trace"
                    ? "crosshair"
                    : "pointer";
      }
      invalidate();
    }
    function cancel(keepOrigin = false) {
      window.clearTimeout(timer);
      const id = press?.id;
      press = null;
      if (id !== undefined && canvas.hasPointerCapture(id))
        canvas.releasePointerCapture(id);
      aim.held = null;
      aim.step = -1;
      aim.pull = aim.split = aim.holdStart = 0;
      if (!keepOrigin) aim.origin = null;
      aim.joined = false;
      highlight(null);
      aim.cursor.set(0, 0);
      canvas.style.cursor = "grab";
      invalidate();
    }
    function up(e: PointerEvent) {
      if (!press || press.id !== e.pointerId) return;
      move(e);
      const { hit, moved } = press;
      if (mode === "trace" && hit) {
        const end = traceEnd(
          aim.origin,
          aim.hovered ? bank(aim.hovered.name) : null,
        );
        cancel(!end);
        if (end) open(end);
        return;
      }
      if (
        hit &&
        ((mode === "hold" && !moved) || mode === "scrub" || mode === "glide")
      ) {
        const index = mode === "hold" ? press.section : aim.step;
        cancel();
        select(index);
        return;
      }
      const reveal =
        hit &&
        ((mode === "pull" && (!moved || aim.split >= 0.82)) ||
          ((mode === "choose" ||
            mode === "turn" ||
            mode === "compose" ||
            mode === "replay") &&
            !moved));
      if (mode === "compare" && hit && !moved)
        compare(bank(hit.name) === "wave" ? 1 : 0);
      cancel();
      if (reveal && hit) open(bank(hit.name));
    }
    function leave() {
      if (!press) cancel(true);
    }
    function lost(e: PointerEvent) {
      if (press?.id === e.pointerId) cancel();
    }
    function blur() {
      cancel();
    }
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointercancel", lost);
    canvas.addEventListener("lostpointercapture", lost);
    window.addEventListener("blur", blur);
    return () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointercancel", lost);
      canvas.removeEventListener("lostpointercapture", lost);
      window.removeEventListener("blur", blur);
      cancel();
      controls.current = null;
    };
  }, [gl, camera, controls, invalidate, meshes, open, ray, mode, select]);
  return target;
}
