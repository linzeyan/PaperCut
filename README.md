# PaperCut

Fold a sheet of paper on screen, cut it, and see it unfolded: <https://papercutting.pages.dev>

Drag a corner to fold, or start from a ready-made fold, then cut with a freehand line, a polygon,
a rectangle or a circle. The unfolded sheet follows while you draw. Download it as PNG, or as SVG
in real millimetres for a cutting machine.

It works with a mouse, a pen or a finger, in English and Traditional Chinese, and nothing leaves
the browser.

## Development

Needs [mise](https://mise.jdx.dev), Rust with rustup, Node 22 and pnpm.

```bash
make setup
make run
```

`make` lists the other targets. Run `make check` before a push; a push to `main` runs the tests
and deploys the site.

- `crates/geom-core`: folding, cutting and unfolding, in Rust compiled to WebAssembly
- `web`: the interface, in React
- `docs/spec.md`: what it does and the file format
