import { describe, expect, it, vi } from "vitest";
import type { Scenario } from "../domain/types";
import { downloadTextFile, scenarioToJson, unfoldedPolygonsToSvg } from "./files";

const scenario: Scenario = {
  version: 1,
  paper: { width: 300, height: 300 },
  steps: [],
};

describe("export/files", () => {
  it("serializes scenario to stable json", () => {
    const json = scenarioToJson(scenario);
    expect(json).toContain('"version": 1');
    expect(json).toContain('"width": 300');
  });

  it("builds unfolded svg with merged path content", () => {
    const svg = unfoldedPolygonsToSvg(
      [
        {
          vertices: [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
            { x: 10, y: 10 },
          ],
        },
      ],
      100,
      100,
    );
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">');
    expect(svg).toContain('<path d="M 0 0 L 10 0 L 10 10 Z"');
  });

  it("downloads text file via blob URL", () => {
    const createObjectURL = vi.fn(() => "blob:test");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
    const click = vi.fn();
    const createElement = vi.spyOn(document, "createElement").mockImplementation(() => {
      return {
        href: "",
        download: "",
        click,
      } as unknown as HTMLAnchorElement;
    });

    downloadTextFile("scenario.json", "application/json", "{}");

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(createElement).toHaveBeenCalledWith("a");
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
  });
});
