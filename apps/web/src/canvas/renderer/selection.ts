import type { BoardElement } from "../../types/element";
import { getElementsBounds, getSelectionHandles } from "../utils/elements";

export function drawSelection(
  ctx: CanvasRenderingContext2D,
  elements: BoardElement[],
  zoom: number
) {
  const bounds = getElementsBounds(elements);
  if (!bounds) return;

  const scale = 1 / zoom;

  ctx.save();

  ctx.strokeStyle = "#6965db";
  ctx.lineWidth = 1.5 * scale;
  ctx.setLineDash([5 * scale, 4 * scale]);
  ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);
  ctx.setLineDash([]);

  const handleSize = 8 * scale;

  for (const { point } of getSelectionHandles(elements)) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#6965db";
    ctx.lineWidth = 1.5 * scale;

    ctx.beginPath();
    ctx.rect(
      point.x - handleSize / 2,
      point.y - handleSize / 2,
      handleSize,
      handleSize
    );
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function drawMarquee(
  ctx: CanvasRenderingContext2D,
  bounds: { x: number; y: number; width: number; height: number },
  zoom: number
) {
  const scale = 1 / zoom;

  ctx.save();
  ctx.fillStyle = "rgba(105, 101, 219, 0.08)";
  ctx.strokeStyle = "rgba(105, 101, 219, 0.8)";
  ctx.lineWidth = 1 * scale;
  ctx.setLineDash([4 * scale, 3 * scale]);

  ctx.fillRect(bounds.x, bounds.y, bounds.width, bounds.height);
  ctx.strokeRect(bounds.x, bounds.y, bounds.width, bounds.height);

  ctx.restore();
}
