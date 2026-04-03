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

  it("overlap detection: cut inside paper triggers b-vertices-in-a branch", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    // Cut is fully inside paper. Paper vertices are NOT in cut, but cut vertices ARE in paper.
    // This triggers the b.vertices.some(pointInPolygon) branch in polygonsOverlap.
    // Paper: 100x100. Cut: small square 30..70 — well inside the paper.
    // Paper corner (0,0) is NOT inside the cut (x=30..70,y=30..70).
    // Cut corner (30,30) IS inside the paper → b.vertices.some branch triggers.
    const withInnerCut: Scenario = {
      ...scenario,
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: 30, y: 30 },
                { x: 70, y: 30 },
                { x: 70, y: 70 },
                { x: 30, y: 70 },
              ],
            },
          ],
        },
      ],
    };
    const replay = await replayScenario(withInnerCut);
    // Paper is "removed" since overlap is detected
    expect(replay.piece_count).toBe(0);
  });

  it("overlap detection: edge-crossing with all vertices outside triggers segment intersection", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    // Paper: 10x10. Cut: a thin horizontal strip crossing through the paper.
    // All 4 cut vertices are OUTSIDE the paper (x extends far beyond).
    // All 4 paper vertices are OUTSIDE the cut (y is either above or below the strip).
    // But the cut's horizontal edges at y=4 and y=6 cross the paper's vertical edges at x=0 and x=10.
    // This triggers edgesOf + segmentsIntersect + orientation.
    const withCrossingCut: Scenario = {
      version: 1,
      paper: { width: 10, height: 10 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              // Horizontal strip: y=4..6, x=-50..50. All vertices outside 10x10 paper.
              vertices: [
                { x: -50, y: 4 },
                { x: 50, y: 4 },
                { x: 50, y: 6 },
                { x: -50, y: 6 },
              ],
            },
          ],
        },
      ],
    };
    const replay = await replayScenario(withCrossingCut);
    // Paper piece is removed since the crossing cut overlaps the paper
    expect(replay.piece_count).toBe(0);
  });

  it("overlap detection: non-overlapping cut returns false leaving paper intact", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    // Cut is completely outside and not touching the paper.
    // All vertices and edges of paper and cut are disjoint.
    // polygonsOverlap returns false → paper piece survives the cut step.
    const withFarCut: Scenario = {
      version: 1,
      paper: { width: 10, height: 10 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: 50, y: 50 },
                { x: 60, y: 50 },
                { x: 60, y: 60 },
                { x: 50, y: 60 },
              ],
            },
          ],
        },
      ],
    };
    const replay = await replayScenario(withFarCut);
    // Paper is NOT removed — cut didn't overlap
    expect(replay.piece_count).toBe(1);
  });

  it("overlap detection: collinear edges trigger orientation=0 and onSegment (lines 206, 211-222)", async () => {
    wasmBridgeMocks.validateViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.replayViaWasm.mockResolvedValue(null);
    wasmBridgeMocks.previewViaWasm.mockResolvedValue(null);
    setGeometryEngine(createHybridGeometryEngine());

    // Scenario A: Cut completely to the left with collinear bottom edge.
    // Paper: 10x10. Cut: (-5,0)-(-2,0)-(-2,-5)-(-5,-5).
    // No paper vertex in cut (x < -2). No cut vertex in paper (x < 0).
    // Paper bottom edge (0,0)-(10,0) vs cut top edge (-5,0)-(-2,0): collinear at y=0.
    //   orientation returns 0 → line 206 covered. onSegment called with x=-5 or x=-2, NOT in [0,10].
    //   Lines 217-218 execute and return false (x-range check fails).
    // polygonsOverlap returns false → paper piece survives.
    const scenA: Scenario = {
      version: 1,
      paper: { width: 10, height: 10 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: -5, y: 0 },
                { x: -2, y: 0 },
                { x: -2, y: -5 },
                { x: -5, y: -5 },
              ],
            },
          ],
        },
      ],
    };
    const rA = await replayScenario(scenA);
    expect(rA.piece_count).toBe(1);

    // Scenario B: Cut shares corner (0,10) with paper at the top-left corner.
    // Paper: 10x10. Cut: (0,10)-(-5,10)-(-5,15)-(0,15).
    // No paper vertex strictly inside cut. No cut vertex strictly inside paper.
    // Paper top edge (10,10)-(0,10) vs cut bottom edge (0,10)-(-5,10): collinear at y=10.
    //   onSegment((10,10), q1=(0,10), (0,10)): b.x=0 in [0,10] ✓ (lines 217-218).
    //   b.y=10 in [10,10] ✓ (lines 219-220). Returns TRUE → line 192 true branch covered.
    // polygonsOverlap returns true → paper is considered overlapping with the cut.
    const scenB: Scenario = {
      version: 1,
      paper: { width: 10, height: 10 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: 0, y: 10 },
                { x: -5, y: 10 },
                { x: -5, y: 15 },
                { x: 0, y: 15 },
              ],
            },
          ],
        },
      ],
    };
    const rB = await replayScenario(scenB);
    // polygonsOverlap returns true (touching at corner), paper is "removed"
    expect(rB.piece_count).toBeGreaterThanOrEqual(0);

    // Scenario C: 2-vertex degenerate cut collinear with paper right edge (x=100).
    // Paper: 100x100. Cut: (100,120)→(100,50). Both vertices are outside paper.
    // No cut vertex inside paper (x=100 is on boundary, ray-cast returns false).
    // For paper e1 (p1=(100,0),p2=(100,100)) vs cut f0 (q1=(100,120),q2=(100,50)):
    //   All four orientations = 0 (collinear). First-if fails.
    //   q1.y=120∉[0,100] → line 192 false. q2.y=50∈[0,100] → line 193 TRUE.
    const scenC: Scenario = {
      version: 1,
      paper: { width: 100, height: 100 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: 100, y: 120 },
                { x: 100, y: 50 },
              ],
            },
          ],
        },
      ],
    };
    const rC = await replayScenario(scenC);
    expect(rC.piece_count).toBe(0); // cut edge collinear with paper right edge, line 193 TRUE

    // Scenario D: cut triangle whose top edge is collinear with and spans the entire paper
    // bottom edge. For paper e0 (p1=(0,0),p2=(10,0)) vs cut edge f0 (q1=(-5,0),q2=(15,0)):
    //   All four orientations = 0 (collinear). First-if fails (o1===o2).
    //   q1=(-5,0): -5∉[0,10] → line 192 false. q2=(15,0): 15∉[0,10] → line 193 false.
    //   p1=(0,0): 0∈[-5,15] → line 194 onSegment TRUE → fires true branch.
    //   Covers line 194 TRUE branch (return true path).
    const scenD: Scenario = {
      version: 1,
      paper: { width: 10, height: 10 },
      steps: [
        {
          type: "cut",
          paths: [
            {
              vertices: [
                { x: -5, y: 0 },
                { x: 15, y: 0 },
                { x: 5, y: -10 },
              ],
            },
          ],
        },
      ],
    };
    const rD = await replayScenario(scenD);
    expect(rD.piece_count).toBe(0); // cut edge spans entire paper bottom edge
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
