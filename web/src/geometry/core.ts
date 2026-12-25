import init, { replay as wasmReplay } from "../../pkg/geom_core.js";
import type { Replay, Scenario } from "../domain/types";

export async function loadCore(): Promise<void> {
  await init();
}

let known: Scenario | null = null;

export function replay(scenario: Scenario): Replay {
  const { paper, steps } = scenario;
  const before = known?.paper === paper ? known.steps : [];
  const changed = steps.findIndex((step, index) => step !== before[index]);
  const keep = changed < 0 ? steps.length : changed;
  known = null;
  const result = wasmReplay(paper, keep, steps.slice(keep)) as Replay;
  known = scenario;
  return result;
}
