import { afterEach, describe, expect, it } from "vitest";
import type { FoldStep, Scenario } from "../domain/types";
import {
  loadWasmExports,
  previewViaWasm,
  replayViaWasm,
  setWasmLoaderForTest,
  validateViaWasm,
} from "./wasmBridge";

const foldStep: FoldStep = {
  type: "fold",
  line: { p1: { x: 50, y: 0 }, p2: { x: 50, y: 100 } },
  side: "positive",
  kind: "valley",
};

const scenario: Scenario = {
  version: 1,
  paper: { width: 100, height: 100 },
  steps: [foldStep],
};

afterEach(() => {
  setWasmLoaderForTest(null);
});

describe("geometry/wasmBridge", () => {
  it("uses default loader path and returns null when module is missing", async () => {
    setWasmLoaderForTest(null);
    expect(await loadWasmExports()).toBeNull();
  });

  it("returns null when wasm module is unavailable", async () => {
    setWasmLoaderForTest(async () => {
      throw new Error("no wasm");
    });
    expect(await loadWasmExports()).toBeNull();
    expect(await replayViaWasm(scenario, { int_scale: 1000, simplify_epsilon: 2 })).toBeNull();
  });

  it("supports loader modules that require explicit init", async () => {
    let initCalled = false;
    setWasmLoaderForTest(async () => ({
      default: async () => {
        initCalled = true;
      },
      wasm_validate_scenario: () => undefined,
      wasm_replay_scenario: () => ({
        folded_silhouette: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
        unfolded_result: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
        piece_count: 1,
      }),
      wasm_preview_after_fold: () => ({
        folded_silhouette: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
      }),
    }));

    await loadWasmExports();
    expect(initCalled).toBe(true);
  });

  it("loads wasm module and replays scenario", async () => {
    setWasmLoaderForTest(async () => ({
      wasm_validate_scenario: () => undefined,
      wasm_replay_scenario: () => ({
        folded_silhouette: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
        unfolded_result: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
        piece_count: 1,
      }),
      wasm_preview_after_fold: () => ({
        folded_silhouette: [
          {
            vertices: [
              { x: 0, y: 0 },
              { x: 1000, y: 0 },
              { x: 0, y: 1000 },
            ],
          },
        ],
      }),
    }));

    const replay = await replayViaWasm(scenario, { int_scale: 1000, simplify_epsilon: 2 });
    expect(replay?.piece_count).toBe(1);
    expect(replay?.unfolded_result[0].vertices[1].x).toBe(1);

    const preview = await previewViaWasm(scenario, foldStep, {
      int_scale: 1000,
      simplify_epsilon: 2,
    });
    expect(preview?.folded_silhouette).toHaveLength(1);

    const validation = await validateViaWasm(scenario, { int_scale: 1000, simplify_epsilon: 2 });
    expect(validation).toBeNull();
  });

  it("handles replay/preview wasm throw branches", async () => {
    setWasmLoaderForTest(async () => ({
      wasm_validate_scenario: () => undefined,
      wasm_replay_scenario: () => {
        throw new Error("replay fail");
      },
      wasm_preview_after_fold: () => {
        throw new Error("preview fail");
      },
    }));

    expect(
      await replayViaWasm(
        {
          ...scenario,
          steps: [
            {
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
            },
          ],
        },
        { int_scale: 1000, simplify_epsilon: 2 },
      ),
    ).toBeNull();

    expect(
      await previewViaWasm(scenario, foldStep, {
        int_scale: 1000,
        simplify_epsilon: 2,
      }),
    ).toBeNull();
  });

  it("maps unknown validate error to internal core error", async () => {
    setWasmLoaderForTest(async () => ({
      wasm_validate_scenario: () => {
        throw "unknown";
      },
      wasm_replay_scenario: () => ({}),
      wasm_preview_after_fold: () => ({}),
    }));

    const err = await validateViaWasm(scenario, { int_scale: 1000, simplify_epsilon: 2 });
    expect(err?.code).toBe("INTERNAL_GEOMETRY_ERROR");
  });

  it("preserves structured core error from wasm", async () => {
    setWasmLoaderForTest(async () => ({
      wasm_validate_scenario: () => {
        throw {
          code: "INVALID_FOLD_LINE",
          message: "bad fold",
          step_index: 2,
        };
      },
      wasm_replay_scenario: () => ({}),
      wasm_preview_after_fold: () => ({}),
    }));

    const err = await validateViaWasm(scenario, { int_scale: 1000, simplify_epsilon: 2 });
    expect(err).toEqual({
      code: "INVALID_FOLD_LINE",
      message: "bad fold",
      step_index: 2,
    });
  });

  it("returns null on preview/validate when wasm is unavailable", async () => {
    setWasmLoaderForTest(async () => {
      throw new Error("no wasm");
    });
    expect(
      await previewViaWasm(scenario, foldStep, {
        int_scale: 1000,
        simplify_epsilon: 2,
      }),
    ).toBeNull();
    expect(
      await validateViaWasm(scenario, {
        int_scale: 1000,
        simplify_epsilon: 2,
      }),
    ).toBeNull();
  });
});
