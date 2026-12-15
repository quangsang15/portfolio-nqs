import { describe, expect, it } from "vitest";
import {
  CLOSED_BAND,
  OPEN_BAND,
  bandEdge,
  bandPoint,
  buildBand,
  morphPositions,
  nodePosition,
} from "./spectral";

describe("SPECTRAL continuum geometry", () => {
  it("builds a closed band with consistent counts", () => {
    const band = buildBand(CLOSED_BAND);
    expect(band.vertexCount).toBe(CLOSED_BAND.steps * (CLOSED_BAND.across + 1));
    expect(band.triangleCount).toBe(CLOSED_BAND.steps * CLOSED_BAND.across * 2);
    expect(band.positions.length).toBe(band.vertexCount * 3);
    for (const index of band.indices) {
      expect(index).toBeLessThan(band.vertexCount);
    }
  });

  it("closes the loop through the half twist", () => {
    // The parametrisation itself is seamless: at u = 2π the ribbon is the
    // same surface as u = 0 with the width order mirrored. The built mesh
    // joins its last sampled ring to the first in that mirrored order, so
    // there is no gap, only the ordinary one-step sampling distance.
    for (const s of [-1, -0.5, 0, 0.5, 1]) {
      const at2pi = bandPoint(Math.PI * 2, s, CLOSED_BAND);
      const at0 = bandPoint(0, -s, CLOSED_BAND);
      expect(at2pi[0]).toBeCloseTo(at0[0], 5);
      expect(at2pi[1]).toBeCloseTo(at0[1], 5);
      expect(at2pi[2]).toBeCloseTo(at0[2], 5);
    }

    const { steps, across } = CLOSED_BAND;
    const band = buildBand(CLOSED_BAND);
    const at = (i: number, j: number): number[] => {
      const k = (i * (across + 1) + j) * 3;
      return [band.positions[k], band.positions[k + 1], band.positions[k + 2]];
    };
    const ring0 = at(0, 3);
    const ring1 = at(1, 3);
    const ringGap = Math.hypot(
      ring1[0] - ring0[0],
      ring1[1] - ring0[1],
      ring1[2] - ring0[2],
    );
    for (let j = 0; j <= across; j += 1) {
      const last = at(steps - 1, j);
      const first = at(0, across - j);
      const seamGap = Math.hypot(
        last[0] - first[0],
        last[1] - first[1],
        last[2] - first[2],
      );
      // A seam no wider than the normal ring spacing is not a visible gap.
      expect(seamGap).toBeLessThanOrEqual(ringGap * 1.5);
    }
  });

  it("keeps the overall silhouette bounded and the width positive", () => {
    for (let i = 0; i < 64; i += 1) {
      const u = (i / 64) * Math.PI * 2;
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        const [x, y, z] = bandPoint(u, s, CLOSED_BAND);
        const radius = Math.hypot(x, y);
        expect(radius).toBeGreaterThan(0.5);
        expect(radius).toBeLessThan(3);
        expect(Math.abs(z)).toBeLessThan(1.5);
      }
    }
  });

  it("opens outward: the open state has a wider loop than the closed one", () => {
    const closed = buildBand(CLOSED_BAND);
    const open = buildBand(OPEN_BAND);
    const meanRadius = (band: { positions: Float32Array }): number => {
      let sum = 0;
      for (let i = 0; i < band.positions.length; i += 3) {
        sum += Math.hypot(band.positions[i], band.positions[i + 1]);
      }
      return sum / (band.positions.length / 3);
    };
    expect(meanRadius(open)).toBeGreaterThan(meanRadius(closed));
  });

  it("morphs between aligned states without changing vertex count", () => {
    const closed = buildBand(CLOSED_BAND);
    const open = buildBand(OPEN_BAND);
    expect(closed.vertexCount).toBe(open.vertexCount);
    const mid = morphPositions(closed.positions, open.positions, 0.5);
    expect(mid.length).toBe(closed.positions.length);
    for (const value of mid) {
      expect(Number.isFinite(value)).toBe(true);
    }
    // Endpoints reproduce each state exactly.
    const a = morphPositions(closed.positions, open.positions, 0);
    const b = morphPositions(closed.positions, open.positions, 1);
    expect(Array.from(a)).toEqual(Array.from(closed.positions));
    expect(Array.from(b)).toEqual(Array.from(open.positions));
    expect(() =>
      morphPositions(new Float32Array(3), new Float32Array(6), 0.5),
    ).toThrow();
  });

  it("samples one continuous edge shared by the whole surface", () => {
    const edge = bandEdge(CLOSED_BAND, 40);
    expect(edge).toHaveLength(41);
    // The edge returns to its starting point after the full 4π turn.
    const [x0, y0, z0] = edge[0];
    const [x1, y1, z1] = edge[edge.length - 1];
    expect(x1).toBeCloseTo(x0, 3);
    expect(y1).toBeCloseTo(y0, 3);
    expect(z1).toBeCloseTo(z0, 3);
  });

  it("places one connection point per study on a bounded arc", () => {
    for (let i = 0; i < 3; i += 1) {
      const [x, y, z] = nodePosition(i, 3);
      expect(Math.abs(x)).toBeLessThanOrEqual(1.1);
      expect(Math.abs(y)).toBeLessThan(1);
      expect(z).toBeGreaterThan(0);
    }
  });
});
