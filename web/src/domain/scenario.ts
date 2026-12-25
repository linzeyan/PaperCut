import type { CutShape, PaperSize, Scenario, Step } from "./types";

export const DEFAULT_PAPER: PaperSize = { width: 300, height: 300 };
export const MIN_PAPER = 10;
export const MAX_PAPER = 2000;

export function blankScenario(paper: PaperSize = DEFAULT_PAPER): Scenario {
  return { version: 1, paper, steps: [] };
}

export function addStep(scenario: Scenario, step: Step): Scenario {
  return { ...scenario, steps: [...scenario.steps, step] };
}

export function removeStep(scenario: Scenario, index: number): Scenario {
  return { ...scenario, steps: scenario.steps.filter((_, i) => i !== index) };
}

export function isPaperSide(value: unknown): value is number {
  return typeof value === "number" && value >= MIN_PAPER && value <= MAX_PAPER;
}

const CUT_SHAPES: unknown[] = ["freehand", "polygon", "rect", "circle"] satisfies CutShape[];

const isKnownStep = (step: Partial<Step> | null): boolean =>
  step?.type === "fold" || (step?.type === "cut" && CUT_SHAPES.includes(step.shape));

export function parseScenario(json: string): Scenario | null {
  let value: Partial<Scenario> | null;
  try {
    value = JSON.parse(json) as Partial<Scenario> | null;
  } catch {
    return null;
  }
  if (
    value?.version !== 1 ||
    !isPaperSide(value.paper?.width) ||
    !isPaperSide(value.paper?.height) ||
    !Array.isArray(value.steps) ||
    !value.steps.every(isKnownStep)
  ) {
    return null;
  }
  return value as Scenario;
}
