import {
  Mesh,
  PlaneGeometry,
  Raycaster,
  Vector3,
  DoubleSide,
  MeshBasicMaterial,
} from "three";
import { it, expect } from "vitest";
import { prepareRibbon } from "../../src/iris/ribbon";

it.each([true, false])(
  "unfurls the original grid in both directions, bank B %s",
  (side) => {
    const source = new PlaneGeometry(2, 1, 140, 10);
    const mesh = new Mesh(
      source.clone(),
      new MeshBasicMaterial({ side: DoubleSide }),
    );
    const positions = mesh.geometry.attributes.position;
    const rest = positions.array.slice();
    const bend = prepareRibbon(source, 0, side);
    mesh.geometry.computeBoundingBox();
    bend(mesh, 1, 0);
    const projects = positions.array.slice();
    expect(projects).not.toEqual(rest);
    expect(mesh.geometry.boundingBox).toBeNull();
    expect(mesh.geometry.boundingSphere?.radius).toBeGreaterThan(6);
    // Cast through the folded sheet near its centre. This depends on the
    // same geometry that the renderer uses, not an HTML click target.
    const v = new Vector3().fromBufferAttribute(positions, 775);
    const eye = new Vector3(0, 2.72, 16);
    expect(
      new Raycaster(eye, v.sub(eye).normalize()).intersectObject(mesh).length,
    ).toBeGreaterThan(0);
    bend(mesh, 0, 1);
    expect(positions.array).not.toEqual(projects);
    expect(Array.from(positions.array).every(Number.isFinite)).toBe(true);
    bend(mesh, 0, 0);
    expect(positions.array).toEqual(rest);
    expect(source.attributes.position.array).toEqual(rest);
    mesh.geometry.dispose();
    mesh.material.dispose();
    source.dispose();
  },
);

it.each([true, false])(
  "orbits in three axes without moving the foot or accumulating drift, bank B %s",
  (side) => {
    const source = new PlaneGeometry(2, 1, 14, 4);
    const mesh = new Mesh(source.clone());
    const position = mesh.geometry.attributes.position;
    const rest = position.array.slice();
    const bend = prepareRibbon(source, 0.5, side);
    const sample = (time: number) => {
      bend(mesh, 0, 0, 0, time, 1);
      expect(position.array.slice(0, 3)).toEqual(rest.slice(0, 3));
      return new Vector3().fromBufferAttribute(position, 37);
    };
    const start = sample(0),
      quarter = sample(Math.PI / 2);
    for (const axis of ["x", "y", "z"] as const)
      expect(Math.abs(quarter[axis] - start[axis])).toBeGreaterThan(0.01);
    expect(sample(2 * Math.PI).distanceTo(start)).toBeLessThan(0.00001);
    bend(mesh, 0, 0);
    expect(position.array).toEqual(rest);
  },
);

it("keeps the route fixed while successive swells travel behind it", () => {
  const source = new PlaneGeometry(2, 1, 14, 4);
  function heightAndDepth(k: number, back: boolean) {
    const mesh = new Mesh(source.clone());
    const bend = prepareRibbon(source, k, back);
    function point(time: number) {
      bend(mesh, 0, 1, 0, time, 0, 1);
      return new Vector3().fromBufferAttribute(
        mesh.geometry.attributes.position,
        37,
      );
    }
    return point(33).sub(point(32));
  }
  for (const index of [0, 1, 2])
    expect(heightAndDepth((index / 14) ** 1.1, false).length()).toBe(0);
  const streams = [
    heightAndDepth(0.4, false),
    heightAndDepth(0.4, true),
    heightAndDepth(0.8, false),
  ];
  for (const delta of streams) {
    expect(Math.abs(delta.y)).toBeGreaterThan(0.01);
    expect(Math.abs(delta.z)).toBeGreaterThan(0.01);
  }
  expect(streams.some((v) => v.y < 0)).toBe(true);
  expect(streams.some((v) => v.y > 0)).toBe(true);
});
