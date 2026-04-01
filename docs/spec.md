# PaperCut Spec (Plan A: Rust/WASM + Clipper + SVG)

Last updated: 2026-03-31

Related:
- Function design: [fn.md](./fn.md)

## 1. Goals

### 1.1 Product Goal (v1)

Build a browser-based papercut simulator that supports:
1. Define how a rectangular paper is folded.
2. Define cut shapes on the folded paper.
3. Compute and render the unfolded final result.

### 1.2 Out of Scope (v1)

1. Reverse design: infer fold/cut steps from target final shape.
2. Physics simulation (thickness, crease deformation, collision).
3. Collaboration, cloud save, backend API.
4. Printing/export pipeline beyond basic SVG/JSON export.

## 2. Assumptions and Constraints

### 2.1 Assumptions (confirmed)

1. Paper starts as one axis-aligned rectangle in v1.
2. Fold is always a straight line fold (2D mirror transform).
3. Cut input is represented as closed polygon(s) (circle/rect/freehand are converted to polygons).
4. Rendering and interaction run in CSR only.
5. Geometry core is Rust -> WASM; polygon boolean uses Clipper-compatible integer coordinates.

### 2.2 Constraints

1. No backend required.
2. Deterministic geometry results across browsers.
3. Must preserve numerical stability for repeated folds + boolean operations.

## 3. High-Level Architecture

### 3.1 Layers

1. UI Layer (TypeScript + React + SVG)
2. App State Layer (TypeScript, command history + undo/redo)
3. Geometry Core (Rust crate compiled to WASM)
4. Export/Import Layer (JSON schema)

### 3.2 Responsibilities

1. UI Layer:
   - Fold line input, cut shape input, mode switching, preview.
2. App State Layer:
   - Scenario lifecycle, validation, replay pipeline orchestration.
3. Geometry Core:
   - Fold operations, layer mapping, clipping/boolean, unfold projection.
4. Export/Import Layer:
   - Persist scenario and replay deterministic result.

## 4. Coordinate System and Precision

### 4.1 Coordinate Spaces

1. `world`: user-facing continuous coordinate space (float in UI).
2. `int`: internal geometry integer space for robust clipping.

### 4.2 Scale Strategy

1. Fixed scale factor: `S = 1000` (1 world unit = 1000 int units) for v1 default.
2. UI inputs are quantized when entering geometry core:
   - `x_int = round(x_world * S)`
   - `y_int = round(y_world * S)`
3. All polygon boolean and topology operations happen in `int` space.
4. Results sent back to UI are de-quantized:
   - `x_world = x_int / S`
   - `y_world = y_int / S`

### 4.3 Validity Rules

1. Fold line must intersect current folded silhouette.
2. Cut polygon must be closed and non-self-intersecting after simplification.
3. Degenerate polygons (area = 0) are rejected.

## 5. Domain Model

Detailed function-level contract: [fn.md](./fn.md#2-rustwasm-core-api-draft).

### 5.1 Core Entities

1. `PaperShape`:
   - Original polygon (rectangle in v1).
2. `FoldStep`:
   - Infinite fold line (`p1`, `p2`) + `fold_side` (which side moves).
   - `fold_kind` metadata: `mountain | valley` (UI metadata only in v1).
3. `CutStep`:
   - One or multiple closed cut polygons in current folded space.
4. `LayerPiece`:
   - A polygon fragment with a transform chain linking back to original paper.
5. `Scenario`:
   - Ordered list of fold steps and cut steps, with deterministic replay.

### 5.2 Transform Semantics

1. Each fold applies a mirror transform to affected pieces only.
2. Pieces can split when fold line crosses a polygon.
3. Transform chain per piece is preserved for later unfolding.

## 6. Functional Requirements (v1)

### 6.1 Editor Flow

1. User defines paper size.
2. User adds fold steps sequentially.
3. User enters cut mode and draws cut shapes.
4. System computes:
   - Folded preview silhouette.
   - Unfolded final cut result.
5. User can modify/delete a step and replay.

### 6.2 Fold Interaction Requirements

1. Draw fold line by two points.
2. Choose moved side (left/right of directed line).
3. Show immediate folded preview.
4. Validation feedback for invalid folds.

### 6.3 Cut Interaction Requirements

1. Supported tools:
   - Polygon pen
   - Rectangle
   - Circle (approximated polygon)
   - Freehand (resampled polygon)
2. Cut shapes can be added/removed before commit.
3. Commit cut step triggers geometry recompute.

### 6.4 Output Requirements

1. Folded silhouette render.
2. Unfolded final shape render.
3. Export scenario JSON.
4. Export unfolded SVG path with final filled cut regions only (no crease-line overlay in v1 export).

## 7. Non-Functional Requirements

### 7.1 Performance

1. Target: <= 100ms recompute for:
   - up to 10 folds
   - up to 20 cut polygons
   - each polygon <= 200 vertices
2. UI remains interactive while dragging input.

### 7.2 Determinism

1. Same input JSON must produce identical integer geometry output.
2. No browser-dependent floating-point branching in core topology logic.

### 7.3 Maintainability

1. Geometry behavior centralized in Rust core.
2. TS side only orchestrates and renders.
3. All core APIs versioned and schema validated.

## 8. Rendering Specification (SVG-first)

### 8.1 Why SVG in v1

1. Path-level debugging is easier than Canvas.
2. Direct DOM inspect and snapshot testing support.
3. Export path reuse.

### 8.2 Render Layers

1. Background grid + paper bounds.
2. Fold guides (history + active).
3. Folded silhouette.
4. Cut overlays (editable).
5. Unfolded result preview (side panel or split view).

## 9. Data Contract (JSON)

Function-level serializers: [fn.md](./fn.md#3-typescript-app-api-draft).

### 9.1 Scenario JSON (draft)

```json
{
  "version": 1,
  "paper": { "width": 300, "height": 300 },
  "steps": [
    {
      "type": "fold",
      "line": { "p1": [0, 150], "p2": [300, 150] },
      "side": "positive",
      "kind": "valley"
    },
    {
      "type": "cut",
      "paths": [
        [[120, 40], [180, 40], [180, 90], [120, 90]]
      ]
    }
  ]
}
```

### 9.2 Forward Compatibility

1. `paper` remains rectangle-only in v1.
2. Future versions may introduce non-rectangular paper (e.g. circle/custom polygon) through schema extension.

## 10. Validation and Error Handling

### 10.1 Validation Timing

1. Client-side pre-check before calling WASM.
2. WASM core performs strict validation again.

### 10.2 Error Categories

1. `INVALID_FOLD_LINE`
2. `CUT_SELF_INTERSECTION`
3. `DEGENERATE_POLYGON`
4. `NUMERIC_OVERFLOW`
5. `INTERNAL_GEOMETRY_ERROR`

Each error includes:
1. Stable code
2. Human-readable message
3. Optional source step index

## 11. Verification Plan

### 11.1 Unit Tests (Rust)

1. Mirror transform correctness.
2. Polygon split by line.
3. Boolean difference/intersection correctness.
4. Unfold replay consistency.

### 11.2 Integration Tests (TS + WASM)

1. Scenario replay from JSON.
2. Fold/cut edit then recompute.
3. Error mapping from WASM to UI.

### 11.3 Snapshot/Visual Tests

1. SVG path snapshot for canonical scenarios.
2. Regression snapshots for edge cases.

## 12. Milestones

1. M1: Core data model + one fold + one cut + unfold output.
2. M2: Multiple fold steps + robust validation + undo/redo replay.
3. M3: SVG editor tools + export JSON/SVG.
4. M4: Perf pass + deterministic test suite.

## 13. Confirmed Product Decisions

1. Paper shape is rectangle-only in v1; non-rectangular shapes are post-v1.
2. Fold metadata includes `mountain|valley` in v1, as UI-level metadata.
3. Export output includes final filled cut regions only, without crease overlay.
4. Freehand simplification default is Douglas-Peucker.
5. Device scope is desktop-first for v1.

## 14. Freehand Simplification Strategy

1. Default: Douglas-Peucker.
2. Alternative A: Visvalingam-Whyatt.
   - Better local shape preservation on some organic strokes.
   - Less intuitive tolerance control for product tuning.
3. Alternative B: Radial Distance pre-pass + Douglas-Peucker.
   - Better performance on very dense pointer streams.
   - Slightly more complex implementation.

v1 choice:
1. Implement Douglas-Peucker first.
2. Keep extension point in normalization pipeline for future algorithm switch.
