import type {
  BoardElement,
  DiamondElement,
  EllipseElement,
  Point,
  RectangleElement,
} from "../../types/element";

import {
  getPointsBounds,
  mapPointBetweenBounds,
  unionBounds,
  type Bounds,
  type SelectionHandle,
} from "./geometry";
import { measureText } from "./text";

export type ShapeBoardElement =
  | RectangleElement
  | EllipseElement
  | DiamondElement;

export function isShapeElement(
  element: BoardElement
): element is ShapeBoardElement {
  return (
    element.type === "rectangle" ||
    element.type === "ellipse" ||
    element.type === "diamond"
  );
}

export function isLineArrowElement(
  element: BoardElement
): element is Extract<BoardElement, { type: "line" | "arrow" }> {
  return element.type === "line" || element.type === "arrow";
}

export function getElementBounds(element: BoardElement): Bounds {
  switch (element.type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      return {
        x: element.x,
        y: element.y,
        width: element.width,
        height: element.height,
      };

    case "line":
    case "arrow":
      return getPointsBounds([element.start, element.end]);

    case "freedraw":
      return getPointsBounds(element.points);

    case "text": {
      const metrics = measureText(
        element.text,
        element.fontSize,
        element.fontFamily
      );

      return {
        x: element.x,
        y: element.y,
        width: Math.max(metrics.width, element.fontSize * 0.5),
        height: metrics.height,
      };
    }
  }
}

export function getElementsBounds(
  elements: BoardElement[]
): Bounds | null {
  if (elements.length === 0) return null;

  let result = getElementBounds(elements[0]!);

  for (let i = 1; i < elements.length; i++) {
    result = unionBounds(result, getElementBounds(elements[i]!));
  }

  return result;
}

export function translateElement(
  element: BoardElement,
  dx: number,
  dy: number
): BoardElement {
  switch (element.type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      return { ...element, x: element.x + dx, y: element.y + dy };

    case "line":
    case "arrow":
      return {
        ...element,
        start: { x: element.start.x + dx, y: element.start.y + dy },
        end: { x: element.end.x + dx, y: element.end.y + dy },
      };

    case "freedraw":
      return {
        ...element,
        points: element.points.map((point) => ({
          x: point.x + dx,
          y: point.y + dy,
        })),
      };

    case "text":
      return { ...element, x: element.x + dx, y: element.y + dy };
  }
}

export function transformElementBetweenBounds(
  element: BoardElement,
  from: Bounds,
  to: Bounds
): BoardElement {
  switch (element.type) {
    case "rectangle":
      return { ...element, ...to };
    case "ellipse":
      return { ...element, ...to };
    case "diamond":
      return { ...element, ...to };

    case "line":
    case "arrow":
      return {
        ...element,
        start: mapPointBetweenBounds(element.start, from, to),
        end: mapPointBetweenBounds(element.end, from, to),
      };

    case "freedraw":
      return {
        ...element,
        points: element.points.map((point) =>
          mapPointBetweenBounds(point, from, to)
        ),
      };

    case "text": {
      const scale = from.height === 0 ? 1 : to.height / from.height;

      return {
        ...element,
        x: to.x,
        y: to.y,
        fontSize: Math.max(4, element.fontSize * scale),
      };
    }
  }
}

export function cloneElement(element: BoardElement): BoardElement {
  switch (element.type) {
    case "line":
    case "arrow":
      return {
        ...element,
        start: { ...element.start },
        end: { ...element.end },
      };

    case "freedraw":
      return {
        ...element,
        points: element.points.map((point) => ({ ...point })),
      };

    default:
      return { ...element };
  }
}

export function cloneElementWithNewId(
  element: BoardElement
): BoardElement {
  const copy = cloneElement(element);

  return { ...copy, id: crypto.randomUUID() };
}

export interface SelectionHandlePoint {
  handle: SelectionHandle;
  point: Point;
}

export function getSelectionHandles(
  elements: BoardElement[]
): SelectionHandlePoint[] {
  if (elements.length === 1) {
    const element = elements[0];

    if (element && isLineArrowElement(element)) {
      return [
        { handle: "start", point: element.start },
        { handle: "end", point: element.end },
      ];
    }
  }

  const bounds = getElementsBounds(elements);
  if (!bounds) return [];

  return [
    { handle: "nw", point: { x: bounds.x, y: bounds.y } },
    {
      handle: "ne",
      point: { x: bounds.x + bounds.width, y: bounds.y },
    },
    {
      handle: "sw",
      point: { x: bounds.x, y: bounds.y + bounds.height },
    },
    {
      handle: "se",
      point: {
        x: bounds.x + bounds.width,
        y: bounds.y + bounds.height,
      },
    },
  ];
}
