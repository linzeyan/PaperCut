import { describe, expect, it } from "vitest";
import { polygonToSvgPath, polygonsToSvgPaths } from "./svgPath";

describe("render/svgPath", () => {
  it("returns empty path for empty polygon", () => {
    expect(polygonToSvgPath({ vertices: [] })).toBe("");
  });

  it("converts polygon to svg path", () => {
    const path = polygonToSvgPath({
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    });
    expect(path).toBe("M 0 0 L 10 0 L 10 10 Z");
  });

  it("maps multiple polygons", () => {
    const paths = polygonsToSvgPaths([
      {
        vertices: [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 1, y: 1 },
        ],
      },
      {
        vertices: [
          { x: 2, y: 2 },
          { x: 3, y: 2 },
          { x: 3, y: 3 },
        ],
      },
    ]);
    expect(paths).toHaveLength(2);
  });
});
