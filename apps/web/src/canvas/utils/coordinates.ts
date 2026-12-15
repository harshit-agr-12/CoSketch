import type { Viewport } from "../../store/useBoardStore";

export interface Point {
  x: number;
  y: number;
}

export function screenToWorld(
  point: Point,
  viewport: Viewport
): Point {
  return {
    x: (point.x - viewport.x) / viewport.zoom,
    y: (point.y - viewport.y) / viewport.zoom,
  };
}

export function worldToScreen(
  point: Point,
  viewport: Viewport
): Point {
  return {
    x: point.x * viewport.zoom + viewport.x,
    y: point.y * viewport.zoom + viewport.y,
  };
}