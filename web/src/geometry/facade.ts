import type {
  CoreError,
  FoldStep,
  Polygon,
  ReplayOptions,
  ReplayResult,
  Scenario,
  StepPreviewResult,
} from "../domain/types";
import { rectToPolygon } from "./normalize";
import { previewViaWasm, replayViaWasm, validateViaWasm } from "./wasmBridge";

const DEFAULT_OPTIONS: ReplayOptions = {
  int_scale: 1000,
  simplify_epsilon: 2,
};

type GeometryEngine = {
  validateScenario(scenario: Scenario): Promise<void>;
  replayScenario(scenario: Scenario, opts: ReplayOptions): Promise<ReplayResult>;
  previewAfterFold(
    scenario: Scenario,
    fold: FoldStep,
    opts: ReplayOptions,
  ): Promise<StepPreviewResult>;
};

let engine: GeometryEngine = createMockEngine();

export function setGeometryEngine(nextEngine: GeometryEngine): void {
  engine = nextEngine;
}

export async function validateScenario(scenario: Scenario): Promise<void> {
  return engine.validateScenario(scenario);
}

export async function replayScenario(
  scenario: Scenario,
  opts: Partial<ReplayOptions> = {},
): Promise<ReplayResult> {
  return engine.replayScenario(scenario, { ...DEFAULT_OPTIONS, ...opts });
}

export async function previewAfterFold(
  scenario: Scenario,
  fold: FoldStep,
  opts: Partial<ReplayOptions> = {},
): Promise<StepPreviewResult> {
  return engine.previewAfterFold(scenario, fold, { ...DEFAULT_OPTIONS, ...opts });
}

function createMockEngine(): GeometryEngine {
  return {
    async validateScenario(scenario) {
      if (scenario.version !== 1) {
        throw createError("INTERNAL_GEOMETRY_ERROR", "Only version=1 scenario is supported", null);
      }
      if (scenario.paper.width <= 0 || scenario.paper.height <= 0) {
        throw createError("DEGENERATE_POLYGON", "Paper dimensions must be positive", null);
      }
    },
    async replayScenario(scenario) {
      await this.validateScenario(scenario);

      const paper = rectToPolygon(0, 0, scenario.paper.width, scenario.paper.height);
      let current: Polygon[] = [paper];

      for (const step of scenario.steps) {
        if (step.type === "cut") {
          current = current.filter((poly) => !isRemovedByAnyCut(poly, step.paths));
        }
      }

      return {
        folded_silhouette: current,
        unfolded_result: current,
        piece_count: current.length,
      };
    },
    async previewAfterFold(scenario, fold) {
      const replayed = await this.replayScenario(
        {
          ...scenario,
          steps: [...scenario.steps, fold],
        },
        DEFAULT_OPTIONS,
      );

      return { folded_silhouette: replayed.folded_silhouette };
    },
  };
}

export function createHybridGeometryEngine(): GeometryEngine {
  const mockEngine = createMockEngine();

  return {
    async validateScenario(scenario) {
      const wasmError = await validateViaWasm(scenario, DEFAULT_OPTIONS);
      if (wasmError) {
        throw wasmError;
      }
      return mockEngine.validateScenario(scenario);
    },
    async replayScenario(scenario, opts) {
      const wasmResult = await replayViaWasm(scenario, opts);
      if (wasmResult) {
        return wasmResult;
      }
      return mockEngine.replayScenario(scenario, opts);
    },
    async previewAfterFold(scenario, fold, opts) {
      const wasmResult = await previewViaWasm(scenario, fold, opts);
      if (wasmResult) {
        return wasmResult;
      }
      return mockEngine.previewAfterFold(scenario, fold, opts);
    },
  };
}

setGeometryEngine(createHybridGeometryEngine());

function isRemovedByAnyCut(poly: Polygon, cuts: Polygon[]): boolean {
  const centroid = polygonCentroid(poly);
  return cuts.some((cut) => pointInPolygon(centroid.x, centroid.y, cut));
}

function polygonCentroid(poly: Polygon): { x: number; y: number } {
  const count = poly.vertices.length;
  const sums = poly.vertices.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), {
    x: 0,
    y: 0,
  });
  return { x: sums.x / count, y: sums.y / count };
}

function pointInPolygon(x: number, y: number, polygon: Polygon): boolean {
  let inside = false;
  const n = polygon.vertices.length;
  let j = n - 1;

  for (let i = 0; i < n; i += 1) {
    const a = polygon.vertices[i];
    const b = polygon.vertices[j];
    const intersects = a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x;
    if (intersects) {
      inside = !inside;
    }
    j = i;
  }

  return inside;
}

function createError(
  code: CoreError["code"],
  message: string,
  step_index: number | null,
): CoreError {
  return { code, message, step_index };
}
