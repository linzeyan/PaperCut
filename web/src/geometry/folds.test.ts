import { describe, expect, it } from "vitest";
import { addStep, blankScenario } from "../domain/scenario";
import type { PaperSize, Point } from "../domain/types";
import { areaOf, outlinesOf } from "../test/paper";
import { replay } from "./core";
import {
  foldAlong,
  foldOnto,
  gripPoints,
  radialFolds,
  rectangleFolds,
  snap,
  triangleFolds,
} from "./folds";
import { centroidOf, distance } from "./points";
import { circleAround } from "./shapes";

const PRESETS = [4, 5, 6, 8];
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
    expect(layers.map((layer) => layer.back)).toEqual([true]);
    expect(Math.min(...hull.map(({ x }) => x))).toBeCloseTo(150, 2);
  });
});

describe("foldAlong", () => {
  const cornerLine: [Point, Point] = [
    { x: 200, y: 0 },
    { x: 300, y: 120 },
  ];

  it.each([
    ["drawn one way", cornerLine],
    ["drawn the other way", [cornerLine[1], cornerLine[0]] as [Point, Point]],
  ])("folds the small side over along a line %s", (_, [from, to]) => {
    const sheet = blankScenario();
    const { layers } = replay(addStep(sheet, foldAlong(from, to, replay(sheet).hull)));
    const [kept, flap] = layers.map((layer) => areaOf(outlinesOf(layer.path)[0]));
    expect(flap).toBeCloseTo((100 * 120) / 2, 0);
    expect(kept).toBeCloseTo(300 * 300 - flap, 0);
  });

  it("misses when the line passes the paper by", () => {
    const sheet = blankScenario();
    const beside = foldAlong({ x: 320, y: 0 }, { x: 320, y: 300 }, replay(sheet).hull);
    expect(replay(addStep(sheet, beside)).skipped).toEqual([{ index: 0, reason: "misses" }]);
  });
});

describe("folding in half", () => {
  const [square, a4] = PAPERS;
  const cases = [
    { shape: "a rectangle", corners: 4, folds: rectangleFolds, paper: square },
    { shape: "a rectangle", corners: 4, folds: rectangleFolds, paper: a4 },
    { shape: "a triangle", corners: 3, folds: triangleFolds, paper: square },
  ].flatMap((kind) => [1, 2, 3, 4, 5, 6].map((times) => ({ ...kind, times, copies: 2 ** times })));

  it.each(cases)(
    "keeps $paper.width × $paper.height paper $shape after $times folds, $copies layers thick",
    ({ corners, folds, paper, times, copies }) => {
      const wad = { ...blankScenario(paper), steps: folds(paper, times) };
      const folded = replay(wad);
      expect(gripPoints(folded.hull)).toHaveLength(corners * 2);
      expect(folded.skipped).toEqual([]);
      expect(folded.layers, "exact copies are hidden by the top one").toHaveLength(1);
      expect(areaOf(folded.hull)).toBeCloseTo((paper.width * paper.height) / copies, 0);
      expect(outlinesOf(folded.unfolded)).toHaveLength(1);

      const cut = replay(
        addStep(wad, {
          type: "cut",
          shape: "circle",
          paths: [circleAround(centroidOf(folded.hull), 2)],
        }),
      );
      expect(outlinesOf(cut.unfolded)).toHaveLength(1 + copies);
    },
  );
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
