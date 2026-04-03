// Static import so Vite bundles geom_core.js and its .wasm asset at build time
import init, {
  wasm_preview_after_fold,
  wasm_replay_scenario,
  wasm_validate_scenario,
} from "../../pkg/geom_core.js";
import { rectToPolygon } from "./normalize";
import type {
  CoreError,
  FoldStep,
  Point,
  Polygon,
  ReplayOptions,
  ReplayResult,
  Scenario,
  StepPreviewResult,
} from "../domain/types";

type WasmExports = {
  default?: (moduleOrPath?: unknown) => Promise<unknown>;
  wasm_validate_scenario: (input: unknown) => unknown;
  wasm_replay_scenario: (input: unknown, opts: unknown) => unknown;
  wasm_preview_after_fold: (base: unknown, fold: unknown, opts: unknown) => unknown;
};

type WasmLoader = () => Promise<WasmExports>;

let cachedModule: Promise<WasmExports | null> | null = null;

const defaultWasmLoader: WasmLoader = () =>
  Promise.resolve({
    default: init as WasmExports["default"],
    wasm_validate_scenario,
    wasm_replay_scenario,
    wasm_preview_after_fold,
  });
let wasmLoader: WasmLoader = defaultWasmLoader;

export function setWasmLoaderForTest(loader: WasmLoader | null): void {
  wasmLoader = loader ?? defaultWasmLoader;
  cachedModule = null;
}

export async function loadWasmExports(): Promise<WasmExports | null> {
  if (cachedModule) {
    return cachedModule;
  }

  cachedModule = (async () => {
    try {
      const mod = await wasmLoader();
      if (typeof mod.default === "function") {
        await mod.default();
      }
      return mod;
    } catch {
      return null;
    }
  })();

  return cachedModule;
}

export async function replayViaWasm(
  scenario: Scenario,
  opts: ReplayOptions,
): Promise<ReplayResult | null> {
  const wasm = await loadWasmExports();
  if (!wasm) {
    return null;
  }

  try {
    const coreScenario = toCoreScenario(scenario, opts.int_scale);
    const coreOpts: CoreReplayOptions = {
      int_scale: BigInt(opts.int_scale),
      simplify_epsilon: BigInt(opts.simplify_epsilon),
    };
    const raw = wasm.wasm_replay_scenario(coreScenario, coreOpts) as CoreReplayResult;
    return fromCoreReplayResult(raw, opts.int_scale);
  } catch {
    return null;
  }
}

export async function previewViaWasm(
  scenario: Scenario,
  fold: FoldStep,
  opts: ReplayOptions,
): Promise<StepPreviewResult | null> {
  const wasm = await loadWasmExports();
  if (!wasm) {
    return null;
  }

  try {
    const coreScenario = toCoreScenario(scenario, opts.int_scale);
    const coreFold = toCoreFoldStep(fold, opts.int_scale);
    const coreOpts: CoreReplayOptions = {
      int_scale: BigInt(opts.int_scale),
      simplify_epsilon: BigInt(opts.simplify_epsilon),
    };
    const raw = wasm.wasm_preview_after_fold(coreScenario, coreFold, coreOpts) as {
      folded_silhouette: CorePolygon[];
    };
    return {
      folded_silhouette: raw.folded_silhouette.map((polygon) =>
        fromCorePolygon(polygon, opts.int_scale),
      ),
    };
  } catch {
    return null;
  }
}

export async function validateViaWasm(
  scenario: Scenario,
  opts: ReplayOptions,
): Promise<CoreError | null> {
  const wasm = await loadWasmExports();
  if (!wasm) {
    return null;
  }

  try {
    const coreScenario = toCoreScenario(scenario, opts.int_scale);
    wasm.wasm_validate_scenario(coreScenario);
    return null;
  } catch (error) {
    return toCoreError(error);
  }
}

// serde_wasm_bindgen 0.6 requires BigInt for i64 fields
type CorePoint = { x: bigint; y: bigint };
type CorePolygon = { vertices: CorePoint[] };
type CoreFoldStep = {
  line: { p1: CorePoint; p2: CorePoint };
  side: "positive" | "negative";
  kind: "mountain" | "valley";
};
type CoreStep = ({ type: "fold" } & CoreFoldStep) | { type: "cut"; paths: CorePolygon[] };
type CoreScenario = {
  version: 1;
  paper: CorePolygon;
  steps: CoreStep[];
};
type CoreReplayOptions = { int_scale: bigint; simplify_epsilon: bigint };
type CoreReplayResult = {
  folded_silhouette: CorePolygon[];
  unfolded_result: CorePolygon[];
  piece_count: number;
};

function toCoreScenario(scenario: Scenario, scale: number): CoreScenario {
  return {
    version: scenario.version,
    paper: toCorePolygon(rectToPolygon(0, 0, scenario.paper.width, scenario.paper.height), scale),
    steps: scenario.steps.map((step) => {
      if (step.type === "fold") {
        return { type: "fold", ...toCoreFoldStep(step, scale) };
      }
      return {
        type: "cut",
        paths: step.paths.map((path) => toCorePolygon(path, scale)),
      };
    }),
  };
}

function toCoreFoldStep(step: FoldStep, scale: number): CoreFoldStep {
  return {
    line: {
      p1: toCorePoint(step.line.p1, scale),
      p2: toCorePoint(step.line.p2, scale),
    },
    side: step.side,
    kind: step.kind,
  };
}

function toCorePolygon(poly: Polygon, scale: number): CorePolygon {
  return {
    vertices: poly.vertices.map((point) => toCorePoint(point, scale)),
  };
}

function toCorePoint(point: Point, scale: number): CorePoint {
  return {
    x: BigInt(Math.round(point.x * scale)),
    y: BigInt(Math.round(point.y * scale)),
  };
}

function fromCoreReplayResult(result: CoreReplayResult, scale: number): ReplayResult {
  return {
    folded_silhouette: result.folded_silhouette.map((polygon) => fromCorePolygon(polygon, scale)),
    unfolded_result: result.unfolded_result.map((polygon) => fromCorePolygon(polygon, scale)),
    piece_count: result.piece_count,
  };
}

function fromCorePolygon(poly: CorePolygon, scale: number): Polygon {
  return {
    vertices: poly.vertices.map((point) => ({
      x: Number(point.x) / scale,
      y: Number(point.y) / scale,
    })),
  };
}

function toCoreError(value: unknown): CoreError {
  if (isCoreError(value)) {
    return value;
  }
  return {
    code: "INTERNAL_GEOMETRY_ERROR",
    message: "Unknown WASM error",
    step_index: null,
  };
}

function isCoreError(value: unknown): value is CoreError {
  if (!value || typeof value !== "object") {
    return false;
  }
  const asRecord = value as Record<string, unknown>;
  return (
    typeof asRecord.code === "string" &&
    typeof asRecord.message === "string" &&
    "step_index" in asRecord
  );
}
