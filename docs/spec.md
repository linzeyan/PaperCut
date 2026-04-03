# PaperCut Spec (Plan A: Rust/WASM + Clipper + SVG)

Last updated: 2026-04-02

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

### 6.5 Internationalization (i18n)

1. Supported UI languages: `en`, `zh-TW`.
2. Language selection is user-controlled at runtime (no page reload required).
3. All UI labels and validation messages are localized.
4. i18n strings are managed in `web/src/i18n.ts`.
5. Geometry core and JSON schemas are locale-independent (English only).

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
5. Unfolded result preview (dedicated panel, side-by-side with workspace).

## 8b. UI/UX Design Specification

### 8b.1 Layout Overview

Desktop-first, 4-zone layout: top bar + left panel + center canvas + right panel + bottom status bar.

```
┌─────────────────────────────────────────────────────────────────┐
│  Top Bar                                                        │
│  [PaperCut]  [300×300 ▾]  [⟵ Undo] [Redo ⟶] [Reset] [Export▾] [EN▾] │
├──────────┬───────────────────────────┬──────────────────────────┤
│          │                           │                          │
│  Tool    │   Fold Workspace          │   Unfolded Result        │
│  Bar     │   (interactive SVG)       │   (read-only SVG)        │
│          │                           │                          │
│  ──────  │                           ├──────────────────────────┤
│  Tool    │                           │   Steps Panel            │
│  Options │                           │   [ ◆ Fold  valley  ✕ ] │
│  (ctx)   │                           │   [ ● Cut   rect    ✕ ] │
│          │                           │   [ ● Cut   circle  ✕ ] │
└──────────┴───────────────────────────┴──────────────────────────┘
│  Status Bar:  [Mode hint / instruction]      [Error message]    │
└─────────────────────────────────────────────────────────────────┘
```

Column widths: Left panel = 200px, Center = `flex: 1`, Right panel = 260px.
Top bar height: 52px. Status bar height: 36px.

### 8b.2 Top Bar

Left to right:
1. **App logo / title** — "PaperCut" wordmark.
2. **Paper size pill** — displays current size (e.g. `300 × 300`); click to expand inline editor with width/height inputs + Set button.
3. **Undo** button — disabled when no history. Icon + label.
4. **Redo** button — disabled at head. Icon + label.
5. **Reset** button — clears scenario to blank.
6. **Export dropdown** — two options: "Export JSON" / "Export SVG". Export SVG is disabled when no result.
7. **Language selector** — `EN` / `繁中` toggle (right-aligned).

### 8b.3 Left Panel — Toolbar

Vertical icon-and-label toolbar. One tool is always active (highlighted with filled background).

| Tool | Canvas Interaction | Description |
|---|---|---|
| Fold | Click P1 → Click P2 | Two-click fold line |
| Rect Cut | Drag | Drag rectangle |
| Circle Cut | Form | Inputs: cx, cy, r, segments |
| Freehand | Draw | Mouse-down drag |
| Polygon | Click vertices | Click to add; commit/clear |

Active tool indicator: left border accent + filled background on the button.

### 8b.4 Left Panel — Tool Options (Contextual)

Rendered below the toolbar. Shows only the relevant controls for the active tool.

- **Fold**: Side selector (Positive / Negative), Kind selector (Valley / Mountain).
- **Rect Cut**: No inputs. Instruction text only.
- **Circle Cut**: cx, cy, r, segments number inputs + "Add" button.
- **Freehand**: "Commit" + "Clear" action buttons. Shows captured point count.
- **Polygon**: "Commit" + "Clear" action buttons. Shows vertex count.

Rules:
1. Switching tools resets in-progress drawing state and clears error.
2. "Commit" is disabled when minimum point count is not met (< 3).

### 8b.5 Center — Fold Workspace Canvas

1. SVG fills remaining height (`100%` of center column minus top/status bar).
2. Cursor: `crosshair` in all drawing modes, `default` in idle.
3. No canvas-side instruction text overlay; instructions live in the status bar.
4. Render layers (bottom to top):
   a. Paper fill (light gray `#e4e7ec`, 1px stroke `#344054`).
   b. Fold history lines (muted dashed, `#98a2b3`).
   c. Cut overlays (orange dashed, `#f79009`).
   d. Active fold guide (blue dashed, `#175cd3`).
   e. Active draw guide (rect/freehand/polygon preview, `#175cd3`).
   f. Folded silhouette (green fill + stroke, `#12b76a`).

### 8b.6 Right Panel — Unfolded Result

1. Read-only SVG, same `viewBox` as workspace canvas.
2. Renders: paper outline + filled cut result (`#f97066` fill, `evenodd` fill rule).
3. "Replaying…" skeleton overlay when geometry recompute is in progress.
4. Panel label: localized "Unfolded Result" heading.

### 8b.7 Right Panel — Steps List

1. Scrollable list below the result SVG.
2. Each step is a **card** with:
   - **Type badge**: `Fold` (blue) or `Cut` (orange).
   - **Summary text**:
     - Fold: `(x1,y1)→(x2,y2) · valley` or `mountain`.
     - Cut: `rect` / `circle` / `polygon` · N paths.
   - **Remove button** (`✕`): icon-only, with `aria-label`.
3. Cards are ordered (index matches step order). No reorder in v1.
4. Empty state: "No steps yet. Pick a tool to start."

### 8b.8 Bottom Status Bar

1. **Left**: current mode instruction string (localized, from `modeInstructionKey`).
2. **Right**: error message in `#b42318` red when present; cleared on next successful action.
3. **Replaying indicator**: spinner icon inline with instruction text when `isReplaying = true`.
4. Height: 36px. Background: `rgba(255,255,255,0.9)`, top border `#d0d5dd`.

### 8b.9 Visual Token Summary

| Token | Value | Used for |
|---|---|---|
| `--fold-color` | `#175cd3` | Fold guides, Fold badge, toolbar active tint |
| `--cut-color` | `#f79009` | Cut overlays, Cut badge |
| `--result-color` | `#12b76a` | Folded silhouette |
| `--unfolded-color` | `#f97066` | Unfolded result fill |
| `--error-color` | `#b42318` | Error text |
| `--border` | `#d0d5dd` | All panel borders |
| `--bg-panel` | `rgba(255,255,255,0.9)` | Sidebar, top bar, status bar |

### 8b.10 Removed / Consolidated (from current implementation)

1. Flat sidebar dump of all form fields → replaced by contextual Tool Options panel.
2. `<details>` "Advanced" section with duplicate buttons → removed entirely.
3. Two stacked vertical canvases → replaced by side-by-side layout (center + right panel).
4. Inline mode text in sidebar → moved to bottom status bar.
5. `handleAddFold` / `handleAddCut` demo-append buttons → removed (canvas-based input only).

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

1. M1: Core data model + one fold + one cut + unfold output. **[Done]**
2. M2: Multiple fold steps + robust validation + undo/redo replay. **[Done]**
3. M3: SVG editor tools (fold/rect/circle/freehand/polygon) + export JSON/SVG + CI gates. **[Done]**
4. M4: Perf pass + deterministic test suite.
5. M5 (post-v1): Reverse design workflow (target shape → infer fold/cut plan).

## 13. CI/CD Pipeline

### 13.1 Gates (required to pass on every PR/push)

1. `pnpm --dir web typecheck` — TypeScript strict type check.
2. `pnpm --dir web coverage` — Vitest coverage, target: 100% statements/branches/functions/lines.
3. `cargo test --manifest-path crates/geom-core/Cargo.toml` — Rust unit tests.
4. `cargo llvm-cov --manifest-path crates/geom-core/Cargo.toml --summary-only` — Rust coverage gate.

### 13.2 Workflow File

`.github/workflows/ci.yml`

### 13.3 WASM Build (manual step, not in CI)

```bash
env -u RUSTC_WRAPPER wasm-pack build crates/geom-core --target web --out-dir ../../web/pkg
```

WASM package is committed to `web/pkg` and excluded from CI rebuild to avoid toolchain pinning overhead in v1.

## 14. Confirmed Product Decisions

1. Paper shape is rectangle-only in v1; non-rectangular shapes are post-v1.
2. Fold metadata includes `mountain|valley` in v1, as UI-level metadata.
3. Export output includes final filled cut regions only, without crease overlay.
4. Freehand simplification default is Douglas-Peucker.
5. Device scope is desktop-first for v1.
6. WASM module path uses `import.meta.env.BASE_URL` prefix to support relative static file hosting.
7. `PolygonI` is a single closed ring; hole topology is not preserved in v1 (known limitation).
8. Redo branch is truncated on any new step append from an undone state.
9. i18n is runtime-switchable with no page reload; strings live in `web/src/i18n.ts`.

## 15. Freehand Simplification Strategy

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
