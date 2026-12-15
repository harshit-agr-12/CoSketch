import type { Point } from "../../types/element";

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type CornerHandle = "nw" | "ne" | "sw" | "se";
export type SelectionHandle = CornerHandle | "start" | "end";

export function normalizeBounds(a: Point, b: Point): Bounds {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

export function getPointsBounds(points: Point[]): Bounds {
  if (points.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const point of points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function unionBounds(a: Bounds, b: Bounds): Bounds {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  const right = Math.max(a.x + a.width, b.x + b.width);
  const bottom = Math.max(a.y + a.height, b.y + b.height);

  return { x, y, width: right - x, height: bottom - y };
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

export function pointInBounds(
  point: Point,
  bounds: Bounds,
  tolerance = 0
): boolean {
  return (
    point.x >= bounds.x - tolerance &&
    point.x <= bounds.x + bounds.width + tolerance &&
    point.y >= bounds.y - tolerance &&
    point.y <= bounds.y + bounds.height + tolerance
  );
}

export function mapPointBetweenBounds(
  point: Point,
  from: Bounds,
  to: Bounds
): Point {
  const ratioX = from.width === 0 ? 0 : (point.x - from.x) / from.width;
  const ratioY = from.height === 0 ? 0 : (point.y - from.y) / from.height;

  return {
    x: to.x + ratioX * to.width,
    y: to.y + ratioY * to.height,
  };
}

export function resizeBoundsFromHandle(
  original: Bounds,
  handle: CornerHandle,
  point: Point,
  minSize = 1
): Bounds {
  let left = original.x;
  let top = original.y;
  let right = original.x + original.width;
  let bottom = original.y + original.height;

  switch (handle) {
    case "nw": {
      left = Math.min(point.x, right - minSize);
      top = Math.min(point.y, bottom - minSize);
      break;
    }

    case "ne": {
      right = Math.max(point.x, left + minSize);
      top = Math.min(point.y, bottom - minSize);
      break;
    }

    case "sw": {
      left = Math.min(point.x, right - minSize);
      bottom = Math.max(point.y, top + minSize);
      break;
    }

    case "se": {
      right = Math.max(point.x, left + minSize);
      bottom = Math.max(point.y, top + minSize);
      break;
    }
  }

  return {
    x: left,
    y: top,
    width: right - left,
    height: bottom - top,
  };
}
