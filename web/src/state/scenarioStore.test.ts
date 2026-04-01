import { describe, expect, it } from "vitest";
import { appendFoldStep } from "../domain/commands";
import { createScenarioStore } from "./scenarioStore";

describe("state/scenarioStore", () => {
  it("creates store with initial snapshot", () => {
    const store = createScenarioStore(100, 200);
    expect(store.getCurrent().paper).toEqual({ width: 100, height: 200 });
    expect(store.history()).toHaveLength(1);
  });

  it("pushes snapshots and keeps history", () => {
    const store = createScenarioStore();
    const next = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
      side: "positive",
      kind: "mountain",
    });
    store.push(next);

    expect(store.getCurrent().steps).toHaveLength(1);
    expect(store.history()).toHaveLength(2);
  });

  it("undo and redo move current snapshot", () => {
    const store = createScenarioStore();
    const stepA = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
      side: "positive",
      kind: "mountain",
    });
    store.push(stepA);
    const stepB = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 10, y: 0 }, p2: { x: 0, y: 10 } },
      side: "negative",
      kind: "valley",
    });
    store.push(stepB);

    expect(store.canUndo()).toBe(true);
    expect(store.canRedo()).toBe(false);
    expect(store.getCurrent().steps).toHaveLength(2);

    store.undo();
    expect(store.getCurrent().steps).toHaveLength(1);
    expect(store.canRedo()).toBe(true);

    store.redo();
    expect(store.getCurrent().steps).toHaveLength(2);
    expect(store.canRedo()).toBe(false);
  });

  it("drops redo branch after pushing from undone state", () => {
    const store = createScenarioStore();
    const stepA = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
      side: "positive",
      kind: "mountain",
    });
    store.push(stepA);
    const stepB = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 10, y: 0 }, p2: { x: 0, y: 10 } },
      side: "negative",
      kind: "valley",
    });
    store.push(stepB);

    store.undo();
    const replacement = appendFoldStep(store.getCurrent(), {
      type: "fold",
      line: { p1: { x: 5, y: 0 }, p2: { x: 5, y: 10 } },
      side: "positive",
      kind: "valley",
    });
    store.push(replacement);

    expect(store.history()).toHaveLength(3);
    expect(store.canRedo()).toBe(false);
    expect(store.getCurrent().steps).toHaveLength(2);
  });

  it("undo/redo at boundaries keep current unchanged", () => {
    const store = createScenarioStore();
    expect(store.canUndo()).toBe(false);
    expect(store.undo().steps).toHaveLength(0);
    expect(store.canRedo()).toBe(false);
    expect(store.redo().steps).toHaveLength(0);
  });
});
