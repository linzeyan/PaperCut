import type { Point, Polygon } from "../domain/types";
import { distance } from "./points";

export function rectBetween(a: Point, b: Point): Polygon {
  return {
    vertices: [
      { x: a.x, y: a.y },
      { x: b.x, y: a.y },
      { x: b.x, y: b.y },
      { x: a.x, y: b.y },
    ],
  };
}

export function circleAround(centre: Point, radius: number): Polygon {
  const segments = Math.max(16, Math.ceil(Math.PI / Math.sqrt(0.02 / Math.max(radius, 0.1))));
  return {
    vertices: Array.from({ length: segments }, (_, i) => {
      const angle = (i / segments) * Math.PI * 2;
      return { x: centre.x + Math.cos(angle) * radius, y: centre.y + Math.sin(angle) * radius };
    }),
  };
}

const MIN_GAP_PIXELS = 3;
const FLATNESS_PIXELS = 0.25;

export function strokeToPolygon(points: Point[], pixel: number): Polygon {
  const kept = points.slice(0, 1);
  for (const point of points) {
    if (distance(kept[kept.length - 1], point) >= pixel * MIN_GAP_PIXELS) kept.push(point);
  }
  return { vertices: simplify(curveThrough(kept, pixel), pixel * FLATNESS_PIXELS) };
}

function curveThrough(points: Point[], pixel: number): Point[] {
  const last = points.length - 1;
  return points.flatMap((b, i) => {
    if (i === last) return [b];
    const a = points[Math.max(i - 1, 0)];
    const c = points[i + 1];
    const d = points[Math.min(i + 2, last)];
    const count = Math.ceil(distance(b, c) / (pixel * 2));
    return Array.from({ length: count }, (_, k) => {
      const t = k / count;
      const mix = (p0: number, p1: number, p2: number, p3: number): number =>
        p1 +
        (t / 2) * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * p1 - p0 - 3 * p2 + p3)));
      return { x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) };
    });
  });
}

function simplify(points: Point[], tolerance: number): Point[] {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let farthest = 0;
  let split = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const gap = distanceToSegment(points[i], first, last);
    if (gap > farthest) {
      farthest = gap;
      split = i;
    }
  }
  if (farthest <= tolerance) return [first, last];
  return [
    ...simplify(points.slice(0, split + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(split), tolerance),
  ];
}

function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length2 = dx * dx + dy * dy;
  const t =
    length2 === 0
      ? 0
      : Math.min(1, Math.max(0, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length2));
  return distance(point, { x: a.x + t * dx, y: a.y + t * dy });
}
