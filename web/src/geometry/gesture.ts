import type { Point, Step, Tool } from "../domain/types";
import { distance } from "./points";
import { foldOnto } from "./folds";
import { circleAround, rectBetween, strokeToPolygon } from "./shapes";

export type Gesture = { points: Point[]; pixel: number };

const MIN_DRAG_PIXELS = 4;

export function gestureToStep(tool: Tool, { points, pixel }: Gesture): Step | null {
  const first = points[0];
  const last = points[points.length - 1];
  if (tool === "freehand" || tool === "polygon") {
    const polygon = tool === "polygon" ? { vertices: points } : strokeToPolygon(points, pixel);
    if (polygon.vertices.length < 3) return null;
    return { type: "cut", shape: tool, paths: [polygon] };
  }
  const reach = distance(first, last);
  if (reach < pixel * MIN_DRAG_PIXELS) return null;
  if (tool === "fold") return foldOnto(first, last);
  if (tool === "circle") {
    return { type: "cut", shape: tool, paths: [circleAround(first, reach)] };
  }
  return { type: "cut", shape: tool, paths: [rectBetween(first, last)] };
}
