# Implementation Steps and TODO

Last updated: 2026-04-01
Related:
- Spec: [spec.md](./spec.md)
- Function design: [fn.md](./fn.md)

## 1. Execution Steps (Completed)

1. Create base project layout.
   - Added Rust workspace root `Cargo.toml`.
   - Added crate directory `crates/geom-core/src`.
   - Added frontend directory `web/src` with domain/geometry/render/state modules.
   - Verify: directory structure exists.

2. Scaffold Rust `geom-core` crate and typed WASM boundary.
   - Added [crates/geom-core/Cargo.toml](/Users/ricky/git/PaperCut/crates/geom-core/Cargo.toml) with `wasm-bindgen`, `serde`, `serde-wasm-bindgen`.
   - Added [lib.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/lib.rs) domain types (`ScenarioI`, `FoldStepI`, `CutStepI`) and exported WASM functions:
     - `wasm_validate_scenario`
     - `wasm_replay_scenario`
     - `wasm_preview_after_fold`
   - Verify: `cargo test -p geom-core` passes.

3. Implement initial core modules.
   - Added [error.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/error.rs): `ErrorCode`, `CoreError`.
   - Added [fold.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/fold.rs): fold mirror helpers.
   - Added [clip.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/clip.rs): temporary polygon operations placeholder.
   - Added [replay.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/replay.rs): replay pipeline scaffold.
   - Verify: included unit tests in `lib.rs` for invalid fold validation and replay baseline.

4. Scaffold frontend with CSR (React + Vite + TypeScript).
   - Added [web/package.json](/Users/ricky/git/PaperCut/web/package.json), [web/tsconfig.json](/Users/ricky/git/PaperCut/web/tsconfig.json), [web/vite.config.ts](/Users/ricky/git/PaperCut/web/vite.config.ts), [web/index.html](/Users/ricky/git/PaperCut/web/index.html).
   - Added domain and helper modules:
     - [types.ts](/Users/ricky/git/PaperCut/web/src/domain/types.ts)
     - [commands.ts](/Users/ricky/git/PaperCut/web/src/domain/commands.ts)
     - [normalize.ts](/Users/ricky/git/PaperCut/web/src/geometry/normalize.ts)
     - [facade.ts](/Users/ricky/git/PaperCut/web/src/geometry/facade.ts)
     - [wasmBridge.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.ts)
     - [svgPath.ts](/Users/ricky/git/PaperCut/web/src/render/svgPath.ts)
     - [scenarioStore.ts](/Users/ricky/git/PaperCut/web/src/state/scenarioStore.ts)
   - Added UI:
     - [App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx)
     - [main.tsx](/Users/ricky/git/PaperCut/web/src/main.tsx)
     - [styles.css](/Users/ricky/git/PaperCut/web/src/styles.css)

5. Install frontend dependencies with `pnpm`.
   - Command: `pnpm --dir web install`
   - Status: success.

6. Fix frontend type error.
   - Problem: `previewAfterFold` called `replayScenario` with missing `opts`.
   - Fix file: [facade.ts](/Users/ricky/git/PaperCut/web/src/geometry/facade.ts).
   - Verify: rerun typecheck in next section.

7. Wire typed WASM bridge with fallback.
   - Updated [wasmBridge.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.ts):
     - Dynamic import `/pkg/geom_core.js`
     - Conversion between TS domain types and Rust core types
     - `validateViaWasm`, `replayViaWasm`, `previewViaWasm`
   - Updated [facade.ts](/Users/ricky/git/PaperCut/web/src/geometry/facade.ts):
     - Added `createHybridGeometryEngine()`
     - Prefer WASM result when available, fallback to mock engine when unavailable.

8. Align build workflow to `pnpm` + real crate path.
   - Updated [Makefile](/Users/ricky/git/PaperCut/Makefile):
     - Replaced npm/npx flow with pnpm flow
     - Added `web-install`, `web-typecheck`, `wasm-build`, `dev`
     - Fixed wasm build path to `crates/geom-core`
   - Updated [.gitignore](/Users/ricky/git/PaperCut/.gitignore):
     - Added `web/pkg`
     - Added `*.tsbuildinfo`

9. Replace clipping backend with wasm-compatible Clipper2.
   - Updated [crates/geom-core/Cargo.toml](/Users/ricky/git/PaperCut/crates/geom-core/Cargo.toml):
     - Switched from `geo-clipper` attempt to `clipper2-rust` (pure Rust, wasm-friendly).
   - Updated [clip.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/clip.rs):
     - `polygon_difference` now uses `difference_64`
     - `polygon_intersection` now uses `intersect_64`
     - `simplify_polygon` now uses `simplify_path`

10. Improve fold split behavior.
   - Updated [fold.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/fold.rs):
     - Implemented half-plane clipping based `split_polygon_by_line`
     - `fold_piece` now splits into fixed/moving pieces and mirrors only moving side.
   - Updated [replay.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/replay.rs):
     - Cut paths now go through `simplify_polygon` before boolean difference.

11. Raise coverage to 100% with security/testability adjustments.
   - Updated [web/src/geometry/wasmBridge.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.ts):
     - Consolidated default loader to avoid duplicated dynamic import logic.
     - Moved wasm init (`mod.default`) handling to a single load path.
   - Updated [web/src/geometry/wasmBridge.test.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.test.ts):
     - Added explicit init-path test and unavailable-path test coverage.
   - Updated [web/src/geometry/normalize.test.ts](/Users/ricky/git/PaperCut/web/src/geometry/normalize.test.ts):
     - Added zero-length segment simplification branch coverage.
   - Updated [crates/geom-core/src/clip.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/clip.rs):
     - Removed unnecessary `Result` wrappers for infallible clip operations.
     - Added open/closed path conversion tests.
   - Updated [crates/geom-core/src/fold.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/fold.rs):
     - Removed impossible `Option` branch in line intersection helper.
   - Updated [crates/geom-core/src/replay.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/replay.rs):
     - Separated validated replay path and expanded error/success path tests.
     - Kept strict path validation for untrusted cut input.

12. Split Rust tests into dedicated files and continue v1 output features.
   - Moved inline Rust test modules into dedicated files:
     - [clip_tests.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/clip_tests.rs)
     - [fold_tests.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/fold_tests.rs)
     - [replay_tests.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/replay_tests.rs)
     - [error_tests.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/error_tests.rs)
     - [lib_tests.rs](/Users/ricky/git/PaperCut/crates/geom-core/src/lib_tests.rs)
   - Updated source modules to reference test files with `#[path = "..."]`.
   - Added v1 output/export implementation:
     - [web/src/export/files.ts](/Users/ricky/git/PaperCut/web/src/export/files.ts): scenario JSON serialization, unfolded SVG serialization, file download utility.
     - [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx): `Export Scenario JSON` and `Export Unfolded SVG` actions.
     - [web/src/export/files.test.ts](/Users/ricky/git/PaperCut/web/src/export/files.test.ts) and [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx): export path tests.

13. Fix TS typecheck regression and continue state-layer spec alignment.
   - Fixed `Step` to `FoldStep` mismatch in [web/src/geometry/wasmBridge.test.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.test.ts) by introducing typed `foldStep` fixture.
   - Extended [web/src/state/scenarioStore.ts](/Users/ricky/git/PaperCut/web/src/state/scenarioStore.ts):
     - Added `canUndo`, `canRedo`, `undo`, `redo`.
     - Added redo-branch truncation when pushing from undone state.
   - Expanded [web/src/state/scenarioStore.test.ts](/Users/ricky/git/PaperCut/web/src/state/scenarioStore.test.ts):
     - Added undo/redo flow test.
     - Added boundary behavior tests.
     - Added branch replacement (redo invalidation) test.

14. Continue editor flow: add fold/cut input controls in UI.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added fold input controls (`p1/p2`, side, kind) and `Add Fold From Inputs`.
     - Added rectangle cut input controls (`x/y/w/h`) and `Add Rect Cut From Inputs`.
     - Added client-side validation feedback for degenerate fold line and non-positive cut size.
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added form validation + success-path tests for fold/cut input actions.
     - Added control-change coverage test to keep branch/function coverage at 100%.

15. Continue editor flow: add canvas picking/dragging interactions.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added interaction modes: `pickFoldP1`, `pickFoldP2`, `drawRectCut`.
     - Added canvas event handlers for fold point picking and rectangle drag capture.
     - Added visual guides: fold line guide and drag rectangle preview.
   - Updated [web/src/styles.css](/Users/ricky/git/PaperCut/web/src/styles.css):
     - Added `.inputs`, `.foldGuide`, `.cutGuide` styles.
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added canvas fold picking test.
     - Added drag rectangle success/error path tests.
     - Added zero-size bounding-box fallback test for coordinate conversion.

16. Continue cut tools: add circle cut input flow.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added circle cut form controls (`cx/cy/r/segments`).
     - Added `Add Circle Cut From Inputs` action.
     - Added validation for radius (`> 0`) and segment count (`>= 3`).
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added circle control-change assertions.
     - Added circle cut validation + success-path test.

17. Continue cut tools: add freehand cut canvas workflow.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added freehand interaction mode (`drawFreehandCut`).
     - Added `Draw Freehand Cut On Canvas`, `Commit Freehand Cut`, `Clear Freehand Path`.
     - Added freehand point capture via canvas mouse events and in-canvas polyline preview.
     - Added freehand commit validation and normalize conversion using `freehandToPolygon`.
   - Updated [web/src/styles.css](/Users/ricky/git/PaperCut/web/src/styles.css):
     - Added `.freehandGuide` preview style.
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added freehand validation/error/success test cases.
     - Added non-Error throw path coverage for freehand conversion fallback.

18. Continue editor flow: add polygon cut + in-app history controls.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added polygon cut mode (`drawPolygonCut`) with canvas click point capture.
     - Added polygon controls: `Draw Polygon Cut On Canvas`, `Commit Polygon Cut`, `Clear Polygon Path`.
     - Added in-app history state with `Undo`/`Redo` controls.
     - Added per-step remove action (`Remove Step {index}`).
   - Updated [web/src/styles.css](/Users/ricky/git/PaperCut/web/src/styles.css):
     - Added `.polygonGuide` and `.stepList` styles.
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added polygon preview/validation/success tests.
     - Added non-Error polygon conversion fallback test.
     - Added undo/redo/remove flow coverage.

19. Continue editor flow: add paper size control and dynamic canvas scaling.
   - Updated [web/src/App.tsx](/Users/ricky/git/PaperCut/web/src/App.tsx):
     - Added paper dimension inputs (`Paper Width`, `Paper Height`) and `Set Paper Size`.
     - Added validation for positive paper dimensions.
     - Updated paper rendering/viewBox and canvas coordinate mapping to use current paper size.
   - Updated [web/src/App.test.tsx](/Users/ricky/git/PaperCut/web/src/App.test.tsx):
     - Added paper size validation and success-path tests.
     - Asserted dynamic `viewBox` update after applying paper size.

20. Add CI regression gates for frontend and Rust coverage.
   - Added [ci.yml](/Users/ricky/git/PaperCut/.github/workflows/ci.yml):
     - `pnpm --dir web typecheck`
     - `pnpm --dir web coverage`
     - `cargo test --manifest-path crates/geom-core/Cargo.toml`
     - `cargo llvm-cov --manifest-path crates/geom-core/Cargo.toml --summary-only`

21. Fix static serving compatibility for `web/dist`.
   - Updated [web/vite.config.ts](/Users/ricky/git/PaperCut/web/vite.config.ts):
     - Set `base: "./"` so built asset URLs are relative for static file hosting.
   - Updated [web/src/geometry/wasmBridge.ts](/Users/ricky/git/PaperCut/web/src/geometry/wasmBridge.ts):
     - WASM module path now uses `import.meta.env.BASE_URL` prefix.
   - Added [web/src/vite-env.d.ts](/Users/ricky/git/PaperCut/web/src/vite-env.d.ts):
     - Added Vite `ImportMetaEnv` typing support.
   - Updated [web/package.json](/Users/ricky/git/PaperCut/web/package.json):
     - Build script now copies `pkg` into `dist/pkg` robustly for both working-directory modes.

## 2. Verification Status

1. Rust tests:
   - Command: `env -u RUSTC_WRAPPER cargo test --manifest-path crates/geom-core/Cargo.toml`
   - Result: pass (`39 passed`, `0 failed`).

2. Frontend install:
   - Command: `pnpm --dir web install`
   - Result: pass.

3. Frontend typecheck:
   - Command: `pnpm --dir web typecheck`
   - Result before fix: fail (missing argument in `replayScenario` call).
   - Result after fix: pass.

4. WASM package build:
   - Command: `env -u RUSTC_WRAPPER wasm-pack build crates/geom-core --target web --out-dir ../../web/pkg`
   - Result: pass (needed to bypass `sccache` wrapper in this environment).

5. Frontend production build:
   - Command: `pnpm --dir web build`
   - Result: pass.

6. WASM package rebuild after Clipper2/fold update:
   - Command: `env -u RUSTC_WRAPPER wasm-pack build crates/geom-core --target web --out-dir ../../web/pkg`
   - Result: pass.

7. Web test coverage:
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

8. Rust coverage:
   - Command: `env -u RUSTC_WRAPPER cargo llvm-cov --manifest-path crates/geom-core/Cargo.toml --summary-only`
   - Result: pass, `100%` regions/functions/lines.

9. Rust tests after split-file refactor:
   - Command: `env -u RUSTC_WRAPPER cargo test --manifest-path crates/geom-core/Cargo.toml`
   - Result: pass (`39 passed`, `0 failed`).

10. Web tests after export feature:
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

11. Typecheck and coverage after wasmBridge/scenarioStore updates:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

12. Typecheck and coverage after fold/cut input controls:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

13. Typecheck and coverage after canvas interactions:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

14. Typecheck and coverage after circle cut tool:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

15. Typecheck and coverage after freehand cut workflow:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

16. Typecheck and coverage after polygon/history workflow:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.

17. Cross-check after paper-size and dynamic-canvas update:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.
   - Command: `env -u RUSTC_WRAPPER cargo test --manifest-path crates/geom-core/Cargo.toml`
   - Result: pass (`39 passed`, `0 failed`).

18. Static serving compatibility verification:
   - Command: `pnpm --dir web typecheck`
   - Result: pass.
   - Command: `pnpm --dir web coverage`
   - Result: pass, `100%` statements/branches/functions/lines.
   - Command: `pnpm --dir web build`
   - Result: pass.
   - Check: `web/dist/index.html` uses `./assets/...` relative URLs.
   - Check: `web/dist/pkg` exists and contains `geom_core.js` + `geom_core_bg.wasm`.

## 3. TODO (Next Execution Items)

### UI/UX Redesign (spec: [spec.md §8b](./spec.md#8b-uiux-design-specification)) — **DONE**

Layout target: Top Bar + Left Panel (toolbar + tool options) + Center Canvas + Right Panel (result + steps) + Status Bar.

#### 22. Restructure CSS layout ✓

- File: `web/src/styles.css`
- Replace `.layout { grid-template-columns: 320px 1fr }` with 4-zone layout:
  - `.layout`: `display: grid; grid-template-rows: 52px 1fr 36px; grid-template-columns: 200px 1fr 260px`
  - `.topBar`: spans all 3 columns, row 1. Background `rgba(255,255,255,0.9)`, bottom border.
  - `.leftPanel`: column 1, row 2. `display: flex; flex-direction: column`. Background same as current `.controls`.
  - `.centerCanvas`: column 2, row 2. SVG fills `100%` height.
  - `.rightPanel`: column 3, row 2. `display: flex; flex-direction: column`.
  - `.statusBar`: spans all 3 columns, row 3. `display: flex; justify-content: space-between`.
- Add CSS custom properties (tokens): `--fold-color`, `--cut-color`, `--result-color`, `--unfolded-color`, `--error-color`, `--border`, `--bg-panel`.
- Add toolbar button styles: `.toolBtn`, `.toolBtn.active` (left accent border + tinted background).
- Add step card styles: `.stepCard`, `.stepBadge.fold`, `.stepBadge.cut`.
- Remove: `.controls`, `.canvasWrap`, `.buttons`, `.inputs` (replaced by new zones).
- Verify: layout renders correctly at 1280px+ viewport.

#### 23. Implement TopBar component ✓

- New file: `web/src/components/TopBar.tsx`
- Props: `scenario`, `canUndo`, `canRedo`, `result`, `locale`, `onUndo`, `onRedo`, `onReset`, `onSetPaperSize`, `onExportJson`, `onExportSvg`, `onLocaleChange`
- Elements (left to right):
  1. App title `<h1>PaperCut</h1>`.
  2. Paper size pill: shows `{width} × {height}`. Click expands inline form (width input + height input + Set button).
  3. Undo / Redo buttons (disabled states).
  4. Reset button.
  5. Export `<details>` dropdown: "Export JSON" / "Export SVG" (SVG disabled when `result` is null).
  6. Language selector `<select>`.
- Unit test: mount with mocked props, assert all buttons render and callbacks fire.

#### 24. Implement ToolBar component ✓

- New file: `web/src/components/ToolBar.tsx`
- Props: `activeTool`, `onSelectTool`
- Tools: `fold | rectCut | circleCut | freehand | polygon`
- Each tool renders as a `<button>` with SVG icon (Lucide-style inline SVG, no emoji) + label text.
- Active tool has `.toolBtn.active` class.
- Switching tool calls `onSelectTool(tool)`.
- Unit test: assert active class applied, callback fired on click.

#### 25. Implement ToolOptionsPanel component ✓

- New file: `web/src/components/ToolOptionsPanel.tsx`
- Props: `activeTool`, `foldForm`, `circleCutForm`, `freehandPointCount`, `polygonPointCount`, `isCommitDisabled`, `onFoldFormChange`, `onCircleFormChange`, `onCommit`, `onClear`
- Renders contextual controls per tool:
  - `fold`: side `<select>` + kind `<select>`. No submit button (fold is committed on canvas P2 click).
  - `rectCut`: instruction text only.
  - `circleCut`: cx, cy, r, segments `<input type="number">` + "Add" button.
  - `freehand`: point count display + "Commit" (disabled < 3 points) + "Clear".
  - `polygon`: vertex count display + "Commit" (disabled < 3) + "Clear".
- Unit test: render each tool variant, assert correct controls are shown/hidden.

#### 26. Implement StepsPanel component ✓

- New file: `web/src/components/StepsPanel.tsx`
- Props: `steps`, `onRemove`
- Renders a scrollable list of step cards.
- Each card:
  - Badge: `<span className="stepBadge fold">Fold</span>` or `<span className="stepBadge cut">Cut</span>`.
  - Summary text:
    - Fold: `(p1.x, p1.y) → (p2.x, p2.y) · {kind}`.
    - Cut: `{shape} · {paths.length} path(s)`. Shape is inferred from vertex count heuristic (4 verts = rect, 3+ uniform = circle approximation, else polygon).
  - Remove `<button aria-label="Remove step {index}">✕</button>`.
- Empty state: localized "No steps yet." message.
- Unit test: renders fold/cut cards with correct summaries, remove callback fires.

#### 27. Implement StatusBar component ✓

- New file: `web/src/components/StatusBar.tsx`
- Props: `instruction`, `error`, `isReplaying`
- Left: instruction text. If `isReplaying`, prefix with spinner SVG icon.
- Right: error text in `--error-color` when non-empty; empty string renders nothing.
- Unit test: assert instruction renders, error renders in error style, spinner shown when replaying.

#### 28. Refactor App.tsx to use new components ✓

- File: `web/src/App.tsx`
- Remove: flat sidebar JSX, all `<details>` advanced section, `handleAddFold`, `handleAddCut` demo buttons, duplicate `beginPickFoldP1` / `beginDrawRectCutOnCanvas` in quick actions.
- Replace `InteractionMode` with `ActiveTool` type: `"fold" | "rectCut" | "circleCut" | "freehand" | "polygon"`.
- Tool selection (`setActiveTool`) resets in-progress draw state (dragStart, freehandPoints, polygonPoints) and clears error.
- Compose: `<TopBar>` + `<ToolBar>` + `<ToolOptionsPanel>` + center SVG canvas + `<StepsPanel>` inside `<ResultPanel>` + `<StatusBar>`.
- The center SVG canvas stays inline in App.tsx (event handlers are too tightly coupled to state).
- Remove all `handleAddFold` / `handleAddCut` demo-append functions.
- Verify: `pnpm --dir web typecheck` passes.

#### 29. Update tests ✓

- File: `web/src/App.test.tsx`
  - Remove tests for removed buttons (demo fold/cut, advanced section, duplicate quick action buttons).
  - Update mode-related tests to use `ActiveTool` type.
  - Add smoke tests that TopBar / ToolBar / StepsPanel render inside App.
- New test files for each new component (co-located or in `web/src/test/`).
- Verify: `pnpm --dir web coverage` passes at 100%.

#### 30. Verify full build and CI ✓

- `pnpm --dir web typecheck` → pass.
- `pnpm --dir web coverage` → 100%.
- `pnpm --dir web build` → pass, no broken asset paths.
- Manual smoke: layout renders in 3-zone, tool switching shows correct options, status bar shows instructions.

### Post-v1 TODO

1. Implement v2 reverse workflow:
   - Given target final shape, infer candidate fold/cut steps (currently out of v1 scope).

## 4. Known Gaps / Limitations

1. Current polygon model does not preserve hole topology explicitly in `PolygonI` (single ring only).
2. Reverse-design mode (target shape -> fold/cut plan) is not implemented in this version.
