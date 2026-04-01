import { describe, expect, it } from "vitest";
import {
  appendCutStep,
  appendFoldStep,
  createEmptyScenario,
  redo,
  removeStep,
  replaceStep,
  undo,
} from "./commands";
import type { CutStep, FoldStep } from "./types";

const fold: FoldStep = {
  type: "fold",
  line: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
  side: "positive",
  kind: "valley",
};

const cut: CutStep = {
  type: "cut",
  paths: [
    {
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
      ],
    },
  ],
};

describe("domain/commands", () => {
  it("creates empty scenario", () => {
    expect(createEmptyScenario(100, 200)).toEqual({
      version: 1,
      paper: { width: 100, height: 200 },
      steps: [],
    });
  });

  it("appends fold and cut steps", () => {
    const base = createEmptyScenario(100, 100);
    const withFold = appendFoldStep(base, fold);
    const withCut = appendCutStep(withFold, cut);
    expect(withFold.steps).toHaveLength(1);
    expect(withCut.steps).toHaveLength(2);
  });

  it("replaces and removes steps", () => {
    const base = appendCutStep(appendFoldStep(createEmptyScenario(100, 100), fold), cut);
    const replaced = replaceStep(base, 0, cut);
    expect(replaced.steps[0].type).toBe("cut");

    const removed = removeStep(replaced, 1);
    expect(removed.steps).toHaveLength(1);
  });

  it("undo and redo keep history semantics", () => {
    const s1 = createEmptyScenario(100, 100);
    const s2 = appendFoldStep(s1, fold);
    const history = [s1, s2];
    expect(undo(history)).toEqual([s1]);
    expect(undo([s1])).toEqual([s1]);
    expect(redo(history)).toEqual(history);
  });
});
