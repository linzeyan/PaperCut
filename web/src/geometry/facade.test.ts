import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FoldStep, ReplayResult, Scenario, StepPreviewResult } from "../domain/types";

const wasmBridgeMocks = vi.hoisted(() => ({
  replayViaWasm: vi.fn(),
  previewViaWasm: vi.fn(),
  validateViaWasm: vi.fn(),
}));

vi.mock("./wasmBridge", () => wasmBridgeMocks);

import {
  createHybridGeometryEngine,
  previewAfterFold,
  replayScenario,
  setGeometryEngine,
  validateScenario,
} from "./facade";

const scenario: Scenario = {
  version: 1,
  paper: { width: 100, height: 100 },
  steps: [],
};

const fold: FoldStep = {
  type: "fold",
  line: { p1: { x: 0, y: 0 }, p2: { x: 10, y: 10 } },
  side: "positive",
  kind: "valley",
};

beforeEach(() => {
  wasmBridgeMocks.replayViaWasm.mockReset();
  wasmBridgeMocks.previewViaWasm.mockReset();
  wasmBridgeMocks.validateViaWasm.mockReset();
});

describe("geometry/facade", () => {
  it("supports custom engine injection", async () => {
    const customReplay: ReplayResult = {
      folded_silhouette: [],
      unfolded_result: [],
      piece_count: 7,
    };
    const customPreview: StepPreviewResult = { folded_silhouette: [] };
    setGeometryEngine({
      validateScenario: async () => undefined,
      replayScenario: async () => customReplay,
      previewAfterFold: async () => customPreview,
    });

    await expect(validateScenario(scenario)).resolves.toBeUndefined();
    await expect(replayScenario(scenario)).resolves.toEqual(customReplay);
    await expect(previewAfterFold(scenario, fold)).resolves.toEqual(customPreview);
  });

  it("hybrid engine falls back to mock when wasm returns null", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    const replay = await replayScenario(scenario);
    expect(replay.piece_count).toBe(1);
    const preview = await previewAfterFold(scenario, fold);
    expect(preview.folded_silhouette.length).toBeGreaterThan(0);
  });

  it("hybrid mock validation and cut-removal paths are covered", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    await expect(validateScenario({ ...scenario, version: 2 as 1 })).rejects.toMatchObject({
      code: "INTERNAL_GEOMETRY_ERROR",
    });

    await expect(
      validateScenario({ ...scenario, paper: { width: 0, height: 10 } }),
    ).rejects.toMatchObject({ code: "DEGENERATE_POLYGON" });

    const withCut: Scenario = {
      ...scenario,
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: -10, y: -10 },
                { x: 200, y: -10 },
                { x: 200, y: 200 },
                { x: -10, y: 200 },
              ],
            },
          ],
        },
      ],
    };

    const replay = await replayScenario(withCut);
    expect(replay.piece_count).toBe(0);
  });

  it("hybrid engine uses wasm result when available and surfaces wasm errors", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue({
      code: "INVALID_FOLD_LINE",
      message: "bad fold",
      step_index: 0,
    });
    wasmBridgeMocks.replayViaWasm.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [],
      piece_count: 3,
    });
    wasmBridgeMocks.previewViaWasm.mockResolvedValue({
      folded_silhouette: [],
    });
    setGeometryEngine(createHybridGeometryEngine());

    await expect(validateScenario(scenario)).rejects.toMatchObject({
      code: "INVALID_FOLD_LINE",
    });

    await expect(replayScenario(scenario)).resolves.toMatchObject({ piece_count: 3 });
    await expect(previewAfterFold(scenario, fold)).resolves.toEqual({
      folded_silhouette: [],
    });
  });
});
