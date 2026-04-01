# PaperCut Function Design (Plan A)

Last updated: 2026-03-31

Related:
- Product/architecture spec: [spec.md](./spec.md)

## 1. Design Principles

Mapped from [spec.md](./spec.md#3-high-level-architecture), [spec.md](./spec.md#4-coordinate-system-and-precision), and [spec.md](./spec.md#7-non-functional-requirements).

1. Keep geometry truth in Rust/WASM.
2. Use integer coordinates for clipping/topology operations.
3. Keep TypeScript APIs thin, explicit, and deterministic.
4. Ensure replay by ordered immutable step sequence.

## 2. Rust/WASM Core API (Draft)

Reference requirements:
- Domain model: [spec.md](./spec.md#5-domain-model)
- Functional flow: [spec.md](./spec.md#6-functional-requirements-v1)
- Validation/errors: [spec.md](./spec.md#10-validation-and-error-handling)

## 2.1 Core Types (Rust)

```rust
pub type Int = i64;

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub struct PointI {
    pub x: Int,
    pub y: Int,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct PolygonI {
    pub vertices: Vec<PointI>, // closed ring implied, no duplicated last vertex
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct FoldLineI {
    pub p1: PointI,
    pub p2: PointI,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub enum FoldSide {
    Positive,
    Negative,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct FoldStepI {
    pub line: FoldLineI,
    pub side: FoldSide,
    pub kind: FoldKind,
}

#[derive(Clone, Copy, Debug, Serialize, Deserialize)]
pub enum FoldKind {
    Mountain,
    Valley,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct CutStepI {
    pub paths: Vec<PolygonI>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum StepI {
    #[serde(rename = "fold")]
    Fold(FoldStepI),
    #[serde(rename = "cut")]
    Cut(CutStepI),
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ScenarioI {
    pub version: u32,
    pub paper: PolygonI,
    pub steps: Vec<StepI>,
}
```

## 2.2 Geometry Execution API

```rust
#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ReplayOptions {
    pub int_scale: i64, // default 1000 in TS layer
    pub simplify_epsilon: i64,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct ReplayResultI {
    pub folded_silhouette: Vec<PolygonI>,
    pub unfolded_result: Vec<PolygonI>,
    pub piece_count: usize,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct StepPreviewResultI {
    pub folded_silhouette: Vec<PolygonI>,
}

pub fn validate_scenario(input: &ScenarioI) -> Result<(), CoreError>;
pub fn replay_scenario(input: &ScenarioI, opts: &ReplayOptions) -> Result<ReplayResultI, CoreError>;
pub fn preview_after_fold(
    base: &ScenarioI,
    new_fold: &FoldStepI,
    opts: &ReplayOptions,
) -> Result<StepPreviewResultI, CoreError>;
pub fn apply_cut_on_current_folded(
    folded_silhouette: &[PolygonI],
    cut: &CutStepI,
    opts: &ReplayOptions,
) -> Result<Vec<PolygonI>, CoreError>;
```

Notes:
1. `replay_scenario` is the canonical deterministic pipeline.
2. `preview_after_fold` exists for UI drag/preview loop.
3. `apply_cut_on_current_folded` is optional helper for interactive cut preview.

## 2.3 Internal Core Functions (Rust modules)

```rust
// fold.rs
pub fn split_polygon_by_line(poly: &PolygonI, line: &FoldLineI) -> SplitResult;
pub fn mirror_point_across_line(p: PointI, line: &FoldLineI) -> PointI;
pub fn fold_piece(piece: &LayerPiece, line: &FoldLineI, side: FoldSide) -> Vec<LayerPiece>;

// clip.rs
pub fn polygon_difference(subject: &[PolygonI], clip: &[PolygonI]) -> Result<Vec<PolygonI>, CoreError>;
pub fn polygon_intersection(a: &[PolygonI], b: &[PolygonI]) -> Result<Vec<PolygonI>, CoreError>;
pub fn simplify_polygon(poly: &PolygonI, epsilon: i64) -> PolygonI;

// replay.rs
pub fn replay_steps(paper: &PolygonI, steps: &[StepI], opts: &ReplayOptions) -> Result<State, CoreError>;
pub fn unfold_pieces_to_world(state: &State) -> Result<Vec<PolygonI>, CoreError>;
```

## 2.4 Error Model

Matches [spec.md](./spec.md#102-error-categories).

```rust
#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ErrorCode {
    InvalidFoldLine,
    CutSelfIntersection,
    DegeneratePolygon,
    NumericOverflow,
    InternalGeometryError,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoreError {
    pub code: ErrorCode,
    pub message: String,
    pub step_index: Option<usize>,
}
```

## 2.5 WASM Boundary Exports (Typed Binding)

```rust
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn wasm_validate_scenario(input: JsValue) -> Result<(), JsValue>;

#[wasm_bindgen]
pub fn wasm_replay_scenario(input: JsValue, opts: JsValue) -> Result<JsValue, JsValue>;

#[wasm_bindgen]
pub fn wasm_preview_after_fold(base: JsValue, fold: JsValue, opts: JsValue) -> Result<JsValue, JsValue>;
```

Typed binding notes:
1. `JsValue` + `serde_wasm_bindgen` for structured object exchange without JSON strings.
2. Preserve strict Rust-side schema validation on decode.
3. Return typed object shape to TS facade; avoid manual `JSON.parse/stringify` overhead.

## 3. TypeScript App API (Draft)

Reference requirements:
- Editor flow: [spec.md](./spec.md#61-editor-flow)
- JSON contract: [spec.md](./spec.md#9-data-contract-json)

## 3.1 TS Domain Types

```ts
export type Point = { x: number; y: number };
export type Polygon = { vertices: Point[] };

export type FoldSide = "positive" | "negative";

export type FoldStep = {
  type: "fold";
  line: { p1: Point; p2: Point };
  side: FoldSide;
  kind: "mountain" | "valley";
};

export type CutStep = {
  type: "cut";
  paths: Polygon[];
};

export type Step = FoldStep | CutStep;

export type Scenario = {
  version: 1;
  paper: { width: number; height: number };
  steps: Step[];
};
```

## 3.2 Geometry Facade Functions (TS)

```ts
export function validateScenario(scenario: Scenario): Promise<void>;

export function replayScenario(
  scenario: Scenario,
  opts?: Partial<ReplayOptions>
): Promise<ReplayResult>;

export function previewAfterFold(
  scenario: Scenario,
  fold: FoldStep,
  opts?: Partial<ReplayOptions>
): Promise<StepPreviewResult>;
```

Behavior:
1. Converts world floats <-> int coordinates.
2. Calls typed WASM functions via `JsValue` interop.
3. Maps `CoreError` to UI error objects.

## 3.3 App State / Command Functions

```ts
export function createEmptyScenario(width: number, height: number): Scenario;
export function appendFoldStep(s: Scenario, fold: FoldStep): Scenario;
export function appendCutStep(s: Scenario, cut: CutStep): Scenario;
export function replaceStep(s: Scenario, index: number, step: Step): Scenario;
export function removeStep(s: Scenario, index: number): Scenario;

export function undo(history: Scenario[]): Scenario[];
export function redo(history: Scenario[]): Scenario[];
```

State rules:
1. Steps are append-only by default; edit/remove creates new scenario snapshot.
2. Any change invalidates cached replay result after changed index.

## 3.4 Input Normalization Functions

```ts
export function rectToPolygon(x: number, y: number, w: number, h: number): Polygon;
export function circleToPolygon(cx: number, cy: number, r: number, segments?: number): Polygon;
export function freehandToPolygon(points: Point[], epsilon?: number): Polygon;
export function ensureSimpleClosedPolygon(poly: Polygon): Polygon | never;
```

Default strategy:
1. `freehandToPolygon` uses Douglas-Peucker by default.
2. Keep optional algorithm switch in implementation:
   - `"douglas-peucker"` (default)
   - `"visvalingam"`
   - `"radial-distance+dp"`

## 3.5 Render Mapping Functions

```ts
export function polygonToSvgPath(poly: Polygon): string;
export function polygonsToSvgPaths(polys: Polygon[]): string[];
export function foldLineToSvg(line: FoldStep["line"]): { x1: number; y1: number; x2: number; y2: number };
```

## 4. Suggested File Layout

Related architecture: [spec.md](./spec.md#31-layers).

```txt
PaperCut/
  docs/
    spec.md
    fn.md
  web/
    src/
      domain/types.ts
      domain/commands.ts
      geometry/facade.ts
      geometry/normalize.ts
      render/svgPath.ts
      state/scenarioStore.ts
  crates/
    geom-core/
      src/
        lib.rs
        error.rs
        fold.rs
        clip.rs
        replay.rs
```

## 5. Test Function Matrix

Mapped from [spec.md](./spec.md#11-verification-plan).

1. Rust unit tests:
   - `test_mirror_point_across_line`
   - `test_split_polygon_by_line`
   - `test_polygon_difference_simple_hole`
   - `test_unfold_replay_consistency`
2. TS integration tests:
   - `replayScenario_returns_unfolded_result`
   - `previewAfterFold_rejects_invalid_fold`
   - `validateScenario_maps_core_error_code`
3. SVG snapshot tests:
   - `canonical_single_fold_single_cut.svg.snap`

## 6. Confirmed Decisions

1. WASM boundary uses typed binding (`JsValue` + serde conversion), not JSON string API.
2. `FoldStep` includes explicit `mountain|valley` metadata in v1.
3. `freehandToPolygon` default algorithm is Douglas-Peucker.
4. Scenario schema stays on `version: 1` in v1; migration framework is deferred.
