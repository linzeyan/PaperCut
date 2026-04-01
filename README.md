# PaperCut

PaperCut is a browser-based papercut simulator.

Current scope (v1):
- Start from a rectangular paper.
- Add fold steps and cut steps.
- Preview folded silhouette and unfolded final result.
- Export scenario JSON and unfolded SVG.
- Run fully on the frontend (CSR), with Rust/WASM geometry core.

## Tech Stack

- Frontend: React + TypeScript + Vite
- Geometry core: Rust (`crates/geom-core`) + `wasm-bindgen`
- Polygon clipping: `clipper2-rust` in the Rust core
- Package manager: `pnpm`

## Monorepo Layout

- `web/`: frontend app
- `crates/geom-core/`: Rust/WASM geometry core
- `docs/`: spec and function design documents

## Prerequisites

- Node.js 22+
- pnpm 9+
- Rust stable toolchain
- `wasm-pack` (for rebuilding WASM package)

## Quick Start

1. Install web dependencies:

```bash
pnpm --dir web install
```

2. Build WASM package (if you changed Rust code):

```bash
wasm-pack build crates/geom-core --target web --out-dir ../../web/pkg
```

3. Start frontend dev server:

```bash
pnpm --dir web dev
```

## Build and Deploy

Build static assets:

```bash
pnpm --dir web build
```

Deploy the generated `web/dist` folder to any static hosting server.

For local static verification:

```bash
pnpx serve web/dist
```

## Language (i18n)

Supported UI languages:
- `en`
- `zh-TW`

Use the **Language** selector in the app to switch.

## Typical Workflow

1. Set paper size.
2. Add fold steps (from inputs or canvas picking).
3. Add cut steps (rectangle/circle/freehand/polygon).
4. The app auto-replays after each step change.
5. Review both:
   - **Unfolded Result**
   - **Folded Silhouette**
6. Export JSON or SVG.

## Commands

Frontend:

```bash
pnpm --dir web typecheck
pnpm --dir web test
pnpm --dir web coverage
pnpm --dir web build
```

Rust core:

```bash
cargo test --manifest-path crates/geom-core/Cargo.toml
cargo llvm-cov --manifest-path crates/geom-core/Cargo.toml --summary-only
```

## Known Limitations (v1)

- Paper shape is rectangle-only.
- Reverse design (target shape -> infer fold/cut plan) is not implemented.
- The current unfold model is geometric replay oriented; no physical paper thickness simulation.

## License

Internal project (no license file defined yet).
