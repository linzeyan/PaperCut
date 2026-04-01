import { createEmptyScenario } from "../domain/commands";
import type { Scenario } from "../domain/types";

export type ScenarioStore = {
  getCurrent(): Scenario;
  push(next: Scenario): void;
  canUndo(): boolean;
  canRedo(): boolean;
  undo(): Scenario;
  redo(): Scenario;
  history(): readonly Scenario[];
};

export function createScenarioStore(width = 300, height = 300): ScenarioStore {
  const snapshots: Scenario[] = [createEmptyScenario(width, height)];
  let cursor = 0;

  return {
    getCurrent() {
      return snapshots[cursor];
    },
    push(next) {
      snapshots.splice(cursor + 1);
      snapshots.push(next);
      cursor = snapshots.length - 1;
    },
    canUndo() {
      return cursor > 0;
    },
    canRedo() {
      return cursor < snapshots.length - 1;
    },
    undo() {
      if (cursor > 0) {
        cursor -= 1;
      }
      return snapshots[cursor];
    },
    redo() {
      if (cursor < snapshots.length - 1) {
        cursor += 1;
      }
      return snapshots[cursor];
    },
    history() {
      return snapshots;
    },
  };
}
