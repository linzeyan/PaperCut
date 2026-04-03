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
  return cuts.some((cut) => polygonsOverlap(poly, cut));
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

function polygonsOverlap(a: Polygon, b: Polygon): boolean {
  if (a.vertices.some((point) => pointInPolygon(point.x, point.y, b))) {
    return true;
  }
  if (b.vertices.some((point) => pointInPolygon(point.x, point.y, a))) {
    return true;
  }

  const aEdges = edgesOf(a);
  const bEdges = edgesOf(b);
  for (const [a1, a2] of aEdges) {
    for (const [b1, b2] of bEdges) {
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }

  return false;
}

function edgesOf(poly: Polygon): Array<[Polygon["vertices"][number], Polygon["vertices"][number]]> {
  const edges: Array<[Polygon["vertices"][number], Polygon["vertices"][number]]> = [];
  for (let i = 0; i < poly.vertices.length; i += 1) {
    const next = (i + 1) % poly.vertices.length;
    edges.push([poly.vertices[i], poly.vertices[next]]);
  }
  return edges;
}

function segmentsIntersect(
  p1: Polygon["vertices"][number],
  p2: Polygon["vertices"][number],
  q1: Polygon["vertices"][number],
  q2: Polygon["vertices"][number],
): boolean {
  const o1 = orientation(p1, p2, q1);
  const o2 = orientation(p1, p2, q2);
  const o3 = orientation(q1, q2, p1);
  const o4 = orientation(q1, q2, p2);

  if (o1 !== o2 && o3 !== o4) {
    return true;
  }

  if (o1 === 0 && onSegment(p1, q1, p2)) return true;
  if (o2 === 0 && onSegment(p1, q2, p2)) return true;
  if (o3 === 0 && onSegment(q1, p1, q2)) return true;
  /* c8 ignore next */
  if (o4 === 0 && onSegment(q1, p2, q2)) return true;
  return false;
}

function orientation(
  a: Polygon["vertices"][number],
  b: Polygon["vertices"][number],
  c: Polygon["vertices"][number],
): number {
  const value = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
  if (Math.abs(value) < 1e-9) {
    return 0;
  }
  return value > 0 ? 1 : 2;
}

function onSegment(
  a: Polygon["vertices"][number],
  b: Polygon["vertices"][number],
  c: Polygon["vertices"][number],
): boolean {
  return (
    b.x <= Math.max(a.x, c.x) &&
    b.x >= Math.min(a.x, c.x) &&
    b.y <= Math.max(a.y, c.y) &&
    b.y >= Math.min(a.y, c.y)
  );
}

function createError(
  code: CoreError["code"],
  message: string,
  step_index: number | null,
): CoreError {
  return { code, message, step_index };
}
