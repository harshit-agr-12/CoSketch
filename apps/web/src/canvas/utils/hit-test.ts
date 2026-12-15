import type {
  BoardElement,
  FreeDrawElement,
  LineElement,
  Point,
} from "../../types/element";

import {
  getElementBounds,
  type ShapeBoardElement,
} from "./elements";
import { boundsIntersect, pointInBounds, type Bounds } from "./geometry";

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }

  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared)
  );

  const closestX = a.x + t * dx;
  const closestY = a.y + t * dy;

  return Math.hypot(p.x - closestX, p.y - closestY);
}

function hitTestLine(
  element: LineElement,
  point: Point,
  tolerance: number
): boolean {
  const threshold = Math.max(element.strokeWidth / 2, tolerance);

  return (
    distanceToSegment(point, element.start, element.end) <= threshold
  );
}

function hitTestFreehand(
  element: FreeDrawElement,
  point: Point,
  tolerance: number
): boolean {
  const points = element.points;
  if (points.length === 0) return false;

  const threshold = Math.max(element.strokeWidth / 2, tolerance);

  if (points.length === 1) {
    const onlyPoint = points[0]!;
    return Math.hypot(point.x - onlyPoint.x, point.y - onlyPoint.y) <= threshold;
  }

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;

    if (distanceToSegment(point, a, b) <= threshold) {
      return true;
    }
  }

  return false;
}

function hitTestShape(
  element: ShapeBoardElement,
  point: Point,
  tolerance: number
): boolean {
  const { x, y, width, height } = element;
  const bounds: Bounds = { x, y, width, height };

  switch (element.type) {
    case "rectangle":
      return pointInBounds(point, bounds, tolerance);

    case "ellipse": {
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      const radiusX = width / 2 + tolerance;
      const radiusY = height / 2 + tolerance;

      if (radiusX <= 0 || radiusY <= 0) return false;

      const nx = (point.x - centerX) / radiusX;
      const ny = (point.y - centerY) / radiusY;

      return nx * nx + ny * ny <= 1;
    }

    case "diamond": {
      const centerX = x + width / 2;
      const centerY = y + height / 2;
      const radiusX = width / 2 + tolerance;
      const radiusY = height / 2 + tolerance;

      if (radiusX <= 0 || radiusY <= 0) return false;

      return (
        Math.abs((point.x - centerX) / radiusX) +
          Math.abs((point.y - centerY) / radiusY) <=
        1
      );
    }
  }
}

export function hitTestElement(
  element: BoardElement,
  point: Point,
  tolerance = 0
): boolean {
  switch (element.type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      return hitTestShape(element, point, tolerance);

    case "line":
    case "arrow":
      return hitTestLine(element, point, tolerance);

    case "freedraw":
      return hitTestFreehand(element, point, tolerance);

    case "text":
      return pointInBounds(point, getElementBounds(element), tolerance);
  }
}

export function getElementAtPosition(
  point: Point,
  elements: BoardElement[],
  tolerance = 0
): BoardElement | null {
  // Reverse order because the last element is rendered on top.
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i]!;

    if (hitTestElement(element, point, tolerance)) {
      return element;
    }
  }

  return null;
}

export function getElementsInBounds(
  elements: BoardElement[],
  bounds: Bounds
): BoardElement[] {
  return elements.filter((element) =>
    boundsIntersect(getElementBounds(element), bounds)
  );
}
