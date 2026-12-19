import { it, expect } from "vitest";
import {
  BoxGeometry,
  Mesh,
  PerspectiveCamera,
  Quaternion,
  Vector3,
} from "three";
import { createPassage, gallerySpot } from "../../src/iris/passage";

function sample(figure: Mesh, camera: PerspectiveCamera) {
  const p = figure.position.clone().project(camera);
  const head = new Vector3(0, figure.scale.y, 0)
    .applyQuaternion(camera.quaternion)
    .add(figure.position)
    .project(camera);
  return [
    p.x,
    p.y,
    head.y - p.y,
    ...new Quaternion()
      .copy(camera.quaternion)
      .invert()
      .multiply(figure.quaternion)
      .toArray(),
  ];
}

it.each([
  [0, 1],
  [1, 8],
  [8, 2],
  [2, 6],
  [6, 2],
  [2, 8],
  [8, 1],
  [1, 0],
])(
  "passes the visible foot, depth, orientation and bent mesh from %i to %i",
  (from, to) => {
    const camera = new PerspectiveCamera(49, 1.7, 0.1, 100);
    const body = new Mesh(new BoxGeometry());
    const attr = body.geometry.attributes.position;
    const pass = createPassage(body);
    camera.position.set(1, 1, 9);
    camera.updateMatrixWorld();
    camera.projectionMatrix.elements[9] = 0.24;
    body.rotation.y = 0.47;
    body.position.set(2, -0.3, -1);
    attr.setY(0, 0.27);
    const before = sample(body, camera);
    pass.begin(camera, from, to);
    expect(pass.active).toBe(true);
    camera.position.set(-1, 2, 7);
    camera.rotation.set(-0.06, 0.18, 0);
    camera.updateMatrixWorld();
    camera.projectionMatrix.elements[9] = -0.26;
    body.scale.setScalar(1.24);
    body.rotation.y = -0.3;
    body.position.set(-1, 0.2, 1);
    attr.setY(0, 0.44);
    pass.carry(camera, 0);
    sample(body, camera).forEach((n, i) => expect(n).toBeCloseTo(before[i], 5));
    expect(attr.getY(0)).toBeCloseTo(0.27);
    body.position.set(-0.3, 1, 1);
    pass.carry(camera, 0.46);
    const mid = sample(body, camera);
    pass.begin(camera, to, from);
    body.position.set(1, 0, 1);
    pass.carry(camera, 0);
    sample(body, camera).forEach((n, i) => expect(n).toBeCloseTo(mid[i], 5));
    body.position.set(1, 0, 1);
    pass.carry(camera, 1);
    expect(body.position.toArray()).toEqual([1, 0, 1]);
    expect(pass.active).toBe(false);
  },
);

it("leaves the existing desk jump in control", () => {
  const pass = createPassage(new Mesh(new BoxGeometry()));
  const camera = new PerspectiveCamera();
  pass.begin(camera, 6, 7);
  expect(pass.active).toBe(false);
  pass.begin(camera, 7, 6);
  expect(pass.active).toBe(false);
});

it("places the project stance outside the card labels on both layouts", () => {
  for (let i = 0; i < 100; i++) {
    const wide = gallerySpot(false, i / 10),
      phone = gallerySpot(true, i / 10);
    expect(wide.y - wide.size).toBeGreaterThan(0.7);
    expect(phone.x).toBeLessThan(0.3);
    expect(phone.y - phone.size).toBeGreaterThan(0.6);
  }
});
