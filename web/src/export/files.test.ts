import { describe, expect, it } from "vitest";
import { sheetToSvg } from "./files";

describe("sheetToSvg", () => {
  it("keeps the real paper size and leaves holes open", () => {
    const svg = new DOMParser().parseFromString(
      sheetToSvg("M0 0L210 0L210 297Z", { width: 210, height: 297 }),
      "image/svg+xml",
    ).documentElement;

    expect(svg.getAttribute("width")).toBe("210mm");
    expect(svg.getAttribute("height")).toBe("297mm");
    expect(svg.getAttribute("viewBox")).toBe("0 0 210 297");
    expect(svg.querySelector("path")!.getAttribute("fill-rule")).toBe("evenodd");
  });
});
