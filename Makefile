WASM_CORE_MANIFEST ?= crates/geom-core/Cargo.toml

.PHONY: all fmt lint test web-install wasm-build build dev clean

all: build

fmt:
	@pnpm --dir web format
	@cargo fmt --manifest-path $(WASM_CORE_MANIFEST)

lint:
	@pnpm --dir web lint
	@pnpm --dir web typecheck
	@cargo clippy --manifest-path $(WASM_CORE_MANIFEST) -- -D warnings

test:
	@pnpm --dir web test
	@cargo test --manifest-path $(WASM_CORE_MANIFEST)

web-install:
	@command -v pnpm >/dev/null || (npm install -g pnpm)
	@pnpm --dir web install
	@pnpm --dir web build

wasm-build:
	@command -v wasm-pack >/dev/null || (cargo install wasm-pack)
	@wasm-pack build crates/geom-core --target web --out-dir ../../web/pkg

build: fmt lint test web-install wasm-build

coverage-backend:
	@env -u RUSTC_WRAPPER cargo llvm-cov --manifest-path crates/geom-core/Cargo.toml --summary-only --quiet

coverage-frontend:
	@pnpm --dir web coverage

dev:
	pnpm --dir web dev

preview:
	pnpm --dir web preview

serve:
	pnpx serve web/dist

clean:
	cargo clean --manifest-path $(WASM_CORE_MANIFEST)
	rm -rf web/pkg
