import { describe, expect, it } from "vitest";
import type { CutStep, Point } from "../domain/types";
import { areaOf } from "../test/paper";
import { gestureToStep } from "./gesture";

const cutOf = (tool: "freehand" | "circle" | "rect" | "polygon", points: Point[]) =>
  gestureToStep(tool, { points, pixel: 1 }, []) as CutStep | null;

const squareStroke: Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
].flatMap((corner, i, corners) => {
  const next = corners[(i + 1) % 4];
  return Array.from({ length: 20 }, (_, k) => ({
    x: corner.x + ((next.x - corner.x) * k) / 20,
    y: corner.y + ((next.y - corner.y) * k) / 20,
  }));
});

describe("gestureToStep", () => {
  it("fb20261225e: cuts what a freehand stroke went around, also when it ends on its own start", () => {
    const stroke = [...squareStroke, squareStroke[0]];
    const [outline] = cutOf("freehand", stroke)!.paths;
    expect(areaOf(outline.vertices)).toBeGreaterThan(9_800);
    expect(areaOf(outline.vertices)).toBeLessThan(10_200);
  });

  it("does not turn a shaky hand into hundreds of corners", () => {
    const shaky = squareStroke.flatMap(({ x, y }) => [
      { x, y },
      { x: x + 0.4, y: y - 0.4 },
    ]);
    expect(cutOf("freehand", shaky)!.paths[0].vertices.length).toBeLessThan(60);
  });

  it("draws circles round enough to print", () => {
    const [outline] = cutOf("circle", [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
    ])!.paths;
    const missing = 1 - areaOf(outline.vertices) / (Math.PI * 100 * 100);
    expect(missing).toBeLessThan(0.001);
  });

  it("draws a rectangle from any corner to the opposite one", () => {
    const [outline] = cutOf("rect", [
      { x: 80, y: 60 },
      { x: 20, y: 10 },
    ])!.paths;
    expect(areaOf(outline.vertices)).toBeCloseTo(60 * 50);
  });

  it.each(["fold", "crease", "freehand", "polygon", "rect", "circle"] as const)(
    "takes a stray click with the %s tool as nothing",
    (tool) => {
      const click = {
        points: [
          { x: 50, y: 50 },
          { x: 51, y: 50 },
        ],
        pixel: 1,
      };
      expect(gestureToStep(tool, click, [])).toBeNull();
    },
  );
});
