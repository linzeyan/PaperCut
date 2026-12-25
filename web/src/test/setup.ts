import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { initSync } from "../../pkg/geom_core.js";

initSync({ module: readFileSync(resolve("pkg/geom_core_bg.wasm")) });

Object.assign(SVGElement.prototype, {
  getScreenCTM: () => ({ inverse: () => ({ a: 1 }) }),
  setPointerCapture: () => undefined,
});
Blob.prototype.text ??= function (this: Blob) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsText(this);
  });
};
vi.stubGlobal(
  "PointerEvent",
  class extends MouseEvent {
    readonly isPrimary = true;
    readonly pointerId = 1;
  },
);
vi.stubGlobal(
  "DOMPoint",
  class {
    constructor(
      readonly x: number,
      readonly y: number,
    ) {}
    matrixTransform() {
      return this;
    }
  },
);

beforeEach(() => localStorage.clear());
afterEach(() => cleanup());
