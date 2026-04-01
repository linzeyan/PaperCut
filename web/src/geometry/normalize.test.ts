import { describe, expect, it } from "vitest";
import {
  circleToPolygon,
  ensureSimpleClosedPolygon,
  freehandToPolygon,
  rectToPolygon,
} from "./normalize";

describe("geometry/normalize", () => {
  it("builds rectangle polygon", () => {
    const poly = rectToPolygon(1, 2, 3, 4);
    expect(poly.vertices).toEqual([
      { x: 1, y: 2 },
      { x: 4, y: 2 },
      { x: 4, y: 6 },
      { x: 1, y: 6 },
    ]);
  });

  it("builds circle approximation", () => {
    const circle = circleToPolygon(0, 0, 10, 8);
    expect(circle.vertices).toHaveLength(8);
  });

  it("simplifies freehand path", () => {
    const poly = freehandToPolygon(
      [
        { x: 0, y: 0 },
        { x: 1, y: 0.1 },
        { x: 2, y: 0.2 },
        { x: 3, y: 0 },
        { x: 3, y: 3 },
        { x: 0, y: 3 },
      ],
      0.5,
    );
    expect(poly.vertices.length).toBeGreaterThanOrEqual(3);
  });

  it("throws for too-short freehand", () => {
    expect(() =>
      freehandToPolygon([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]),
    ).toThrow(/at least 3 points/);
  });

  it("deduplicates points and validates polygon", () => {
    const poly = ensureSimpleClosedPolygon({
      vertices: [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 1, y: 1 },
      ],
    });
    expect(poly.vertices).toHaveLength(3);
  });

  it("throws when polygon remains invalid", () => {
    expect(() =>
      ensureSimpleClosedPolygon({
        vertices: [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
      }),
    ).toThrow(/degenerates/);
  });

  it("throws when polygon has fewer than three points before dedupe", () => {
    expect(() =>
      ensureSimpleClosedPolygon({
        vertices: [
          { x: 0, y: 0 },
          { x: 1, y: 1 },
        ],
      }),
    ).toThrow(/at least 3 vertices/);
  });

  it("covers zero-length segment branch in simplification", () => {
    expect(() =>
      freehandToPolygon(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
          { x: 0, y: 0 },
        ],
        0.1,
      ),
    ).toThrow(/at least 3 vertices/);
  });
});
