import init, { replay as wasmReplay } from "../../pkg/geom_core.js";
import type { Replay, Scenario } from "../domain/types";

export async function loadCore(): Promise<void> {
  await init();
}

export function replay(scenario: Scenario): Replay {
  return wasmReplay(scenario) as Replay;
}
