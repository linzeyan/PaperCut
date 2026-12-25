import { describe, expect, it } from "vitest";
import { addStep, blankScenario } from "../domain/scenario";
import type { PaperSize, Point } from "../domain/types";
import { outlinesOf } from "../test/paper";
import { replay } from "./core";
import { foldOnto, gripPoints, radialFolds, snap } from "./folds";
import { distance } from "./points";
import { circleAround } from "./shapes";

const PRESETS = [1, 2, 4, 5, 6, 8];
const PAPERS: PaperSize[] = [
  { width: 300, height: 300 },
  { width: 210, height: 297 },
];

function nearTip(hull: Point[], paper: PaperSize): Point {
  const x = hull.reduce((sum, point) => sum + point.x, 0) / hull.length;
  const y = hull.reduce((sum, point) => sum + point.y, 0) / hull.length;
  const tip = { x: paper.width / 2, y: paper.height / 2 };
  return { x: tip.x + (x - tip.x) * 0.5, y: tip.y + (y - tip.y) * 0.5 };
}

describe("foldOnto", () => {
  it("puts the grabbed spot exactly where it was dropped", () => {
    const dropped = { x: 110, y: 130 };
    const folded = replay(addStep(blankScenario(), foldOnto({ x: 300, y: 300 }, dropped)));

    const flap = folded.layers.find((layer) => layer.back)!;
    const nearest = Math.min(
      ...outlinesOf(flap.path)[0].map((corner) => distance(corner, dropped)),
    );
    expect(nearest).toBeLessThan(0.01);
  });

  it("moves the grabbed side whichever way it is dragged", () => {
    const { layers, hull } = replay(
      addStep(blankScenario(), foldOnto({ x: 0, y: 150 }, { x: 300, y: 150 })),
    );
    expect(layers).toHaveLength(2);
    expect(Math.min(...hull.map(({ x }) => x))).toBeCloseTo(150, 2);
  });
});

describe("radialFolds", () => {
  it.each(PAPERS.flatMap((paper) => PRESETS.map((sectors) => ({ ...paper, sectors }))))(
    "repeats one cut $sectors times, mirrored, on $width × $height paper",
    ({ sectors, ...paper }) => {
      const wedge = { ...blankScenario(paper), steps: radialFolds(paper, sectors) };
      const folded = replay(wedge);
      expect(folded.skipped).toEqual([]);

      const cut = replay(
        addStep(wedge, {
          type: "cut",
          shape: "circle",
          paths: [circleAround(nearTip(folded.hull, paper), 2)],
        }),
      );
      const holes = outlinesOf(cut.unfolded).length - 1;
      expect(holes).toBe(sectors * 2);
    },
  );
});

describe("grips", () => {
  it("offers the corners and the middle of every edge", () => {
    const grips = gripPoints(replay(blankScenario()).hull);
    expect(grips).toHaveLength(8);
    expect(grips).toContainEqual({ x: 300, y: 300 });
    expect(grips).toContainEqual({ x: 150, y: 0 });
  });

  it("snaps to the nearest grip in reach and otherwise leaves the point alone", () => {
    const targets = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ];
    expect(snap({ x: 6, y: 1 }, targets, 8)).toEqual({ x: 10, y: 0 });
    expect(snap({ x: 30, y: 30 }, targets, 8)).toEqual({ x: 30, y: 30 });
  });
});
