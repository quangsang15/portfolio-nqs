import {
  Mesh,
  PlaneGeometry,
  Raycaster,
  Vector3,
  DoubleSide,
  MeshBasicMaterial,
} from "three";
import { it, expect } from "vitest";
import { prepareRibbon } from "./ribbon";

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
