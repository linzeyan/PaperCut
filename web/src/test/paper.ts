import type { Point } from "../domain/types";

export function outlinesOf(path: string): Point[][] {
  return path
    .split("Z")
    .filter(Boolean)
    .map((ring) =>
      ring
        .slice(1)
        .split("L")
        .map((pair) => {
          const [x, y] = pair.split(/[ ,]/).map(Number);
          return { x, y };
        }),
    );
}

export function areaOf(ring: Point[]): number {
  const doubled = ring.reduce((sum, a, i) => {
    const b = ring[(i + 1) % ring.length];
    return sum + a.x * b.y - b.x * a.y;
  }, 0);
  return Math.abs(doubled) / 2;
}
