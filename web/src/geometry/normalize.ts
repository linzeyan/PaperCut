import type { Point, Polygon } from "../domain/types";

export function rectToPolygon(x: number, y: number, w: number, h: number): Polygon {
  return {
    vertices: [
      { x, y },
      { x: x + w, y },
      { x: x + w, y: y + h },
      { x, y: y + h },
    ],
  };
}

export function circleToPolygon(cx: number, cy: number, r: number, segments = 48): Polygon {
  const vertices = Array.from({ length: segments }, (_, i) => {
    const t = (i / segments) * Math.PI * 2;
    return {
      x: cx + Math.cos(t) * r,
      y: cy + Math.sin(t) * r,
    };
  });
  return { vertices };
}

export function freehandToPolygon(points: Point[], epsilon = 2): Polygon {
  if (points.length < 3) {
    throw new Error("Freehand path requires at least 3 points");
  }

  const simplified = douglasPeucker(points, epsilon);
  return ensureSimpleClosedPolygon({ vertices: simplified });
}

export function ensureSimpleClosedPolygon(poly: Polygon): Polygon {
  if (poly.vertices.length < 3) {
    throw new Error("Polygon requires at least 3 vertices");
  }

  const deduped = poly.vertices.filter(
    (point, idx, arr) => idx === 0 || point.x !== arr[idx - 1].x || point.y !== arr[idx - 1].y,
  );

  if (deduped.length < 3) {
    throw new Error("Polygon degenerates after deduplication");
  }

  return { vertices: deduped };
}

function douglasPeucker(points: Point[], epsilon: number): Point[] {
  if (points.length <= 2) {
    return [...points];
  }

  let maxDistance = 0;
  let splitIndex = 0;
  const end = points.length - 1;

  for (let i = 1; i < end; i += 1) {
    const distance = perpendicularDistance(points[i], points[0], points[end]);
    if (distance > maxDistance) {
      maxDistance = distance;
      splitIndex = i;
    }
  }

  if (maxDistance > epsilon) {
    const left = douglasPeucker(points.slice(0, splitIndex + 1), epsilon);
    const right = douglasPeucker(points.slice(splitIndex, points.length), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [points[0], points[end]];
}

function perpendicularDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const denom = Math.hypot(dx, dy);
  if (denom === 0) {
    return 0;
  }
  const num = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x);
  return num / denom;
}
