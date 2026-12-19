import {
  MathUtils,
  Quaternion,
  Vector3,
  type Mesh,
  type PerspectiveCamera,
} from "three";
import { routeOrder } from "./journey";

const { smoothstep: smooth, lerp, clamp } = MathUtils;

// x/y are the projected foot in NDC. z is the projected length of a unit
// along the camera's up axis, so a lens change never changes apparent size.
function project(out: Vector3, body: Mesh, camera: PerspectiveCamera) {
  out.copy(body.position).applyMatrix4(camera.matrixWorldInverse);
  const height = (body.scale.y * camera.projectionMatrix.elements[5]) / -out.z;
  out.applyMatrix4(camera.projectionMatrix);
  out.z = height;
}
function position(
  body: Mesh,
  camera: PerspectiveCamera,
  x: number,
  y: number,
  height: number,
) {
  const m = camera.projectionMatrix.elements;
  const d = (body.scale.y * m[5]) / Math.max(0.001, height);
  body.position
    .set(((x + m[8]) * d) / m[0], ((y + m[9]) * d) / m[5], -d)
    .applyMatrix4(camera.matrixWorld);
}

// The project cards overlap in the middle. Use the lit floor under the
// trailing card on desktop, the opening to its left on a narrow screen.
export function gallerySpot(portrait: boolean, time: number) {
  const drift = Math.sin(time * 0.76);
  return portrait
    ? { x: 0.178 + 0.024 * drift, y: 0.73, size: 0.096 }
    : { x: 0.779 + 0.047 * drift, y: 0.841, size: 0.113 };
}

export function createPassage(body: Mesh) {
  const foot = new Vector3(),
    target = new Vector3(),
    turn = new Quaternion(),
    basis = new Quaternion();
  const attr = body.geometry.attributes.position;
  const pose = attr.array.slice();
  const hands = body.children.map((part) => ({ part, scale: new Vector3() }));
  let direction = 1;
  let active = false,
    aperture = false,
    rail = false,
    board = false;
  function begin(camera: PerspectiveCamera, from: number, to: number) {
    const main = (index: number) => routeOrder.some((i) => i === index);
    const desk = (i: number) => i === 6 || i === 7;
    // Contact and Message already share their own continuous jump.
    const interrupt = active;
    active =
      (main(from) && main(to) && (!(desk(from) && desk(to)) || interrupt)) ||
      from === 2 ||
      to === 2;
    if (!active) return;
    aperture = from < 2 && to < 2;
    rail = from === 8 || to === 8;
    board = desk(from) || desk(to);
    project(foot, body, camera);
    const portrait = camera.aspect <= 1.1;
    const aimX =
      to === 2
        ? gallerySpot(portrait, 0).x
        : to === 8
          ? 0.25
          : to === 6 || to === 7
            ? portrait
              ? 0.16
              : 0.57
            : 0.6;
    direction = aimX * 2 - 1 > foot.x ? 1 : -1;
    turn.copy(camera.quaternion).invert().multiply(body.quaternion);
    pose.set(attr.array);
    for (const { part, scale } of hands) {
      if (part.visible) scale.copy(part.scale);
      else scale.setScalar(0);
    }
  }
  function gallery(camera: PerspectiveCamera, portrait: boolean, time: number) {
    const spot = gallerySpot(portrait, time);
    position(
      body,
      camera,
      2 * spot.x - 1,
      1 - 2 * spot.y,
      (2 * spot.size) / 0.67,
    );
  }
  function carry(camera: PerspectiveCamera, phase: number) {
    if (!active) return;
    if (phase >= 1) {
      active = false;
      return;
    }
    project(target, body, camera);
    // During a pull the aperture and feet already share the drag progress.
    // Otherwise cross the moving glass, clearing the lip before landing.
    const u = smooth(phase, 0, aperture ? 0.28 : board ? 0.88 : 1);
    const arc = 4 * u * (1 - u);
    const guard = 1 - smooth(phase, 0.54, 0.96);
    const x = lerp(target.x, clamp(target.x, -0.89, 0.89), guard);
    const y = lerp(target.y, clamp(target.y, -0.71, 0.42), guard);
    const lift = aperture ? 0 : board ? 0.2 : rail ? 0.132 : 0.065;
    position(
      body,
      camera,
      lerp(foot.x, x, u),
      lerp(foot.y, y, u) + arc * lift,
      lerp(foot.z, target.z, u),
    );
    // Capture the actual deformed rings, not the last chapter's rest pose.
    const blend = smooth(phase, 0, 0.23);
    basis.copy(camera.quaternion).multiply(turn);
    body.quaternion.slerp(basis, 1 - smooth(phase, 0, 0.36));
    if (blend < 1) {
      for (let i = 0; i < pose.length; i++)
        attr.array[i] = lerp(pose[i], attr.array[i], blend);
      for (const { part, scale } of hands) {
        if (!part.visible && scale.y > 0) {
          part.visible = true;
          part.scale.copy(scale).multiplyScalar(1 - blend);
        }
      }
      attr.needsUpdate = true;
    }
  }
  return {
    begin,
    carry,
    gallery,
    get board() {
      return active && board;
    },
    get direction() {
      return direction;
    },
    get active() {
      return active;
    },
    get aperture() {
      return active && aperture;
    },
  };
}
