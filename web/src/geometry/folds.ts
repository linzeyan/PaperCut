import type { FoldStep, PaperSize, Point } from "../domain/types";
import { centroidOf, distance, midpoint } from "./points";

const REACH = 5000;

function creaseThrough(origin: Point, direction: Point, movingPoint: Point): FoldStep {
  const length = Math.hypot(direction.x, direction.y);
  const ux = (direction.x / length) * REACH;
  const uy = (direction.y / length) * REACH;
  const p1 = { x: origin.x - ux, y: origin.y - uy };
  const p2 = { x: origin.x + ux, y: origin.y + uy };
  const turn = ux * (movingPoint.y - origin.y) - uy * (movingPoint.x - origin.x);
  return { type: "fold", line: { p1, p2 }, side: turn > 0 ? "positive" : "negative" };
}

export function foldOnto(from: Point, to: Point): FoldStep {
  const direction = { x: from.y - to.y, y: to.x - from.x };
  return creaseThrough(midpoint(from, to), direction, from);
}

export function foldAlong(from: Point, to: Point, hull: Point[]): FoldStep {
  const middle = centroidOf(hull);
  const direction = { x: to.x - from.x, y: to.y - from.y };
  return creaseThrough(from, direction, { x: 2 * from.x - middle.x, y: 2 * from.y - middle.y });
}

export function halfFolds(paper: PaperSize, times: number): FoldStep[] {
  return paper.width === paper.height ? triangleFolds(paper, times) : rectangleFolds(paper, times);
}

function triangleFolds(paper: PaperSize, times: number): FoldStep[] {
  const steps = radialFolds(paper, 2 ** (Math.min(times, 3) - 1));
  const tip = { x: paper.width / 2, y: paper.height / 2 };
  let square = { x: tip.x, y: 0 };
  let far = { x: 0, y: 0 };
  while (steps.length < times) {
    const middle = midpoint(tip, far);
    steps.push(creaseThrough(middle, { x: square.x - middle.x, y: square.y - middle.y }, far));
    [square, far] = [middle, square];
  }
  return steps;
}

function rectangleFolds({ width, height }: PaperSize, times: number): FoldStep[] {
  return Array.from({ length: times }, (_, i) => {
    if (i === 0 || width > height) {
      width /= 2;
      return creaseThrough({ x: width, y: 0 }, { x: 0, y: 1 }, { x: width * 2, y: 0 });
    }
    height /= 2;
    return creaseThrough({ x: 0, y: height }, { x: 1, y: 0 }, { x: 0, y: height * 2 });
  });
}

export function radialFolds(paper: PaperSize, sectors: number): FoldStep[] {
  const centre = { x: paper.width / 2, y: paper.height / 2 };
  const ray = (degrees: number): Point => {
    const angle = (degrees * Math.PI) / 180;
    return { x: Math.cos(angle), y: -Math.sin(angle) };
  };
  const foldAt = (degrees: number, turnsOver: number): FoldStep => {
    const inside = ray(turnsOver);
    return creaseThrough(centre, ray(degrees), {
      x: centre.x + inside.x,
      y: centre.y + inside.y,
    });
  };

  const steps = [foldAt(90, 0)];
  const sector = 180 / sectors;
  let left = sectors;
  while (left > 1) {
    const kept = left % 2 === 0 ? left / 2 : left - 1;
    steps.push(foldAt(90 + sector * kept, 90 + sector * (kept + 0.5)));
    left = kept;
  }
  return steps;
}

export function gripPoints(hull: Point[]): Point[] {
  const corners = hull.filter((point, i) => {
    const before = hull[(i + hull.length - 1) % hull.length];
    const after = hull[(i + 1) % hull.length];
    const turn =
      Math.atan2(after.y - point.y, after.x - point.x) -
      Math.atan2(point.y - before.y, point.x - before.x);
    return Math.abs(Math.sin(turn / 2)) > 0.1;
  });
  return corners.flatMap((corner, i) => [
    corner,
    midpoint(corner, corners[(i + 1) % corners.length]),
  ]);
}

export function snap(point: Point, targets: Point[], tolerance: number): Point {
  let best = point;
  let reach = tolerance;
  for (const target of targets) {
    const gap = distance(point, target);
    if (gap < reach) {
      best = target;
      reach = gap;
    }
  }
  return best;
}
