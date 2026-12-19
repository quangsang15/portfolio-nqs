import {
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Raycaster,
  Vector3,
} from "three";
import { expect, it } from "vitest";
import { approach, unfold } from "../../src/iris/vault";
import { prepareRibbon } from "../../src/iris/ribbon";
import { liftPane, travel, unlock } from "../../src/iris/gestures";

it("peels the leading edge first and returns exactly to rest on reversal", () => {
  for (let i = 0; i < 24; i++) {
    expect(unfold(0, i)).toBe(0);
    expect(unfold(1, i)).toBe(1);
    expect(unfold(0.36, i)).toBeLessThanOrEqual(unfold(0.59, i));
    if (i) expect(unfold(0.49, i)).toBeLessThan(unfold(0.49, i - 1));
  }
  expect(approach(0)).toBe(0);
  expect(approach(0.5)).toBeCloseTo(1);
  expect(approach(1)).toBeCloseTo(0);
});

it("distinguishes short pulls, committed pulls and vertical lifts", () => {
  expect(travel(70, 1, 390)).toBeLessThan(unlock);
  expect(travel(-108, 2, 390)).toBeGreaterThan(unlock);
  expect(travel(4, -99, 390)).toBe(0);
  expect(liftPane(-90, 700, "wave")).toBeLessThan(-0.48);
  expect(liftPane(-90, 700, "return")).toBeGreaterThan(0.48);
  expect(Math.abs(liftPane(90, 700, "return"))).toBe(0);
});

it.each([false, true])(
  "keeps the reshaped pane pickable without changing the source (bank B %s)",
  (b) => {
    const source = new PlaneGeometry(1, 1, 140, 10);
    const original = source.attributes.position.array.slice();
    const mesh = new Mesh(
      source.clone(),
      new MeshBasicMaterial({ side: DoubleSide }),
    );
    const shape = prepareRibbon(source, 0, b);
    const position = mesh.geometry.attributes.position;
    shape(mesh, 0, 0, 0.43);
    const partial = position.array.slice();
    shape(mesh, 0, 0, 1);
    expect(position.array).not.toEqual(partial);
    const p = new Vector3().fromBufferAttribute(position, 140 * 4 + 65);
    const camera = new Vector3(0, 1.42, 9.6);
    expect(
      new Raycaster(camera, p.sub(camera).normalize()).intersectObject(mesh)
        .length,
    ).toBeGreaterThan(0);
    shape(mesh, 0, 0, 0.43);
    expect(position.array).toEqual(partial);
    shape(mesh, 0, 0);
    expect(position.array).toEqual(original);
    expect(source.attributes.position.array).toEqual(original);
    mesh.geometry.dispose();
    mesh.material.dispose();
    source.dispose();
  },
);
