import type { Polygon } from "../domain/types";

export function polygonToSvgPath(poly: Polygon): string {
  if (poly.vertices.length === 0) {
    return "";
  }
  const [start, ...rest] = poly.vertices;
  const commands = [`M ${start.x} ${start.y}`];
  for (const v of rest) {
    commands.push(`L ${v.x} ${v.y}`);
  }
  commands.push("Z");
  return commands.join(" ");
}

export function polygonsToSvgPaths(polys: Polygon[]): string[] {
  return polys.map(polygonToSvgPath);
}

export function combinePolygonsToSvgPath(polys: Polygon[]): string {
  return polygonsToSvgPaths(polys)
    .filter((path) => path.length > 0)
    .join(" ");
}
