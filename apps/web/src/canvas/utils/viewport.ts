import type { Viewport } from "../../store/useBoardStore";
import type { BoardElement } from "../../types/element";

import type { Point } from "./coordinates";
import { getElementsBounds } from "./elements";

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 5;

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function zoomAtPoint(
  viewport: Viewport,
  point: Point,
  zoomFactor: number
): Viewport {
  const newZoom = clampZoom(viewport.zoom * zoomFactor);

  if (newZoom === viewport.zoom) {
    return viewport;
  }

  const worldX = (point.x - viewport.x) / viewport.zoom;
  const worldY = (point.y - viewport.y) / viewport.zoom;

  return {
    zoom: newZoom,
    x: point.x - worldX * newZoom,
    y: point.y - worldY * newZoom,
  };
}

export function fitViewport(
  elements: BoardElement[],
  width: number,
  height: number,
  padding = 72
): Viewport {
  if (width <= 0 || height <= 0) {
    return { x: 0, y: 0, zoom: 1 };
  }

  const bounds = getElementsBounds(elements);

  if (!bounds || (bounds.width === 0 && bounds.height === 0)) {
    return { x: 0, y: 0, zoom: 1 };
  }

  const availableWidth = Math.max(width - padding * 2, 1);
  const availableHeight = Math.max(height - padding * 2, 1);

  const fitZoom = Math.min(
    availableWidth / Math.max(bounds.width, 1),
    availableHeight / Math.max(bounds.height, 1)
  );

  const zoom = clampZoom(Math.min(1, fitZoom));
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;

  return {
    zoom,
    x: width / 2 - centerX * zoom,
    y: height / 2 - centerY * zoom,
  };
}
