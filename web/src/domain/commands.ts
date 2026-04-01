import type { CutStep, FoldStep, Scenario, Step } from "./types";

export function createEmptyScenario(width: number, height: number): Scenario {
  return {
    version: 1,
    paper: { width, height },
    steps: [],
  };
}

export function appendFoldStep(s: Scenario, fold: FoldStep): Scenario {
  return { ...s, steps: [...s.steps, fold] };
}

export function appendCutStep(s: Scenario, cut: CutStep): Scenario {
  return { ...s, steps: [...s.steps, cut] };
}

export function replaceStep(s: Scenario, index: number, step: Step): Scenario {
  return {
    ...s,
    steps: s.steps.map((current, currentIndex) => (currentIndex === index ? step : current)),
  };
}

export function removeStep(s: Scenario, index: number): Scenario {
  return { ...s, steps: s.steps.filter((_, currentIndex) => currentIndex !== index) };
}

export function undo(history: Scenario[]): Scenario[] {
  if (history.length <= 1) {
    return history;
  }
  return history.slice(0, history.length - 1);
}

export function redo(history: Scenario[]): Scenario[] {
  return history;
}
