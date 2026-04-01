import type { Polygon, Scenario } from "../domain/types";
import { polygonsToSvgPaths } from "../render/svgPath";

export function scenarioToJson(scenario: Scenario): string {
  return JSON.stringify(scenario, null, 2);
}

export function unfoldedPolygonsToSvg(polygons: Polygon[], width: number, height: number): string {
  const paths = polygonsToSvgPaths(polygons).filter((path) => path.length > 0);
  const combinedPath = paths.join(" ");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
    `<path d="${combinedPath}" fill="black" />`,
    "</svg>",
  ].join("");
}

export function downloadTextFile(filename: string, mimeType: string, content: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
