import type { Viewport } from "../../store/useBoardStore";
import type {
  BoardElement,
  DiamondElement,
  FreeDrawElement,
  LineElement,
  TextElement,
} from "../../types/element";

import type { Bounds } from "../utils/geometry";
import { getTextFont, TEXT_LINE_HEIGHT } from "../utils/text";
import { drawMarquee, drawSelection } from "./selection";

const GRID_SPACING = 20;
const MIN_GRID_SCREEN_SPACING = 16;

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  element: DiamondElement
) {
  const { x, y, width, height } = element;

  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width, y + height / 2);
  ctx.lineTo(x + width / 2, y + height);
  ctx.lineTo(x, y + height / 2);
  ctx.closePath();

  ctx.fill();
  ctx.stroke();
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  element: LineElement
) {
  const { start, end } = element;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);

  if (length < 0.5) return;

  const angle = Math.atan2(dy, dx);
  const headLength = Math.min(
    Math.max(10, element.strokeWidth * 3.5),
    Math.max(length * 0.6, 2)
  );
  const spread = Math.PI / 7;

  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - headLength * Math.cos(angle - spread),
    end.y - headLength * Math.sin(angle - spread)
  );
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - headLength * Math.cos(angle + spread),
    end.y - headLength * Math.sin(angle + spread)
  );
  ctx.stroke();
}

function drawLine(
  ctx: CanvasRenderingContext2D,
  element: LineElement
) {
  const { start, end } = element;

  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  if (element.type === "arrow") {
    drawArrowHead(ctx, element);
  }
}

function drawFreehand(
  ctx: CanvasRenderingContext2D,
  element: FreeDrawElement
) {
  const { points } = element;
  if (points.length === 0) return;

  if (points.length === 1) {
    const point = points[0]!;

    ctx.fillStyle = element.strokeColor;
    ctx.beginPath();
    ctx.arc(
      point.x,
      point.y,
      Math.max(element.strokeWidth / 2, 0.5),
      0,
      Math.PI * 2
    );
    ctx.fill();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(points[0]!.x, points[0]!.y);

  if (points.length === 2) {
    ctx.lineTo(points[1]!.x, points[1]!.y);
    ctx.stroke();
    return;
  }

  for (let i = 1; i < points.length - 1; i++) {
    const current = points[i]!;
    const next = points[i + 1]!;
    const midX = (current.x + next.x) / 2;
    const midY = (current.y + next.y) / 2;

    ctx.quadraticCurveTo(current.x, current.y, midX, midY);
  }

  const last = points[points.length - 1]!;
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  element: TextElement
) {
  ctx.fillStyle = element.strokeColor;
  ctx.font = getTextFont(element.fontSize, element.fontFamily);
  ctx.textBaseline = "top";
  ctx.textAlign = "left";

  const lineHeight = element.fontSize * TEXT_LINE_HEIGHT;
  const lines = element.text.split("\n");

  lines.forEach((line, index) => {
    ctx.fillText(line, element.x, element.y + index * lineHeight);
  });
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  element: BoardElement
) {
  ctx.save();

  ctx.strokeStyle = element.strokeColor;
  ctx.fillStyle = element.backgroundColor;
  ctx.lineWidth = element.strokeWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  switch (element.type) {
    case "rectangle":
      ctx.beginPath();
      ctx.rect(element.x, element.y, element.width, element.height);
      ctx.fill();
      ctx.stroke();
      break;

    case "ellipse":
      ctx.beginPath();
      ctx.ellipse(
        element.x + element.width / 2,
        element.y + element.height / 2,
        element.width / 2,
        element.height / 2,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.stroke();
      break;

    case "diamond":
      drawDiamond(ctx, element);
      break;

    case "line":
    case "arrow":
      drawLine(ctx, element);
      break;

    case "freedraw":
      drawFreehand(ctx, element);
      break;

    case "text":
      drawText(ctx, element);
      break;
  }

  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  viewport: Viewport,
  width: number,
  height: number
) {
  let spacing = GRID_SPACING;

  while (spacing * viewport.zoom < MIN_GRID_SCREEN_SPACING) {
    spacing *= 2;
  }

  const worldLeft = -viewport.x / viewport.zoom;
  const worldTop = -viewport.y / viewport.zoom;
  const worldRight = (width - viewport.x) / viewport.zoom;
  const worldBottom = (height - viewport.y) / viewport.zoom;

  const startX = Math.floor(worldLeft / spacing) * spacing;
  const startY = Math.floor(worldTop / spacing) * spacing;

  const dotRadius = 0.85 / viewport.zoom;
  const dotSize = dotRadius * 2;

  ctx.save();
  ctx.fillStyle = "#d4d4d8";

  for (let x = startX; x <= worldRight; x += spacing) {
    for (let y = startY; y <= worldBottom; y += spacing) {
      ctx.fillRect(x - dotRadius, y - dotRadius, dotSize, dotSize);
    }
  }

  ctx.restore();
}

export interface RenderBoardParams {
  elements: BoardElement[];
  previewElement: BoardElement | null;
  selectedElements: BoardElement[];
  marquee: Bounds | null;
  zoom: number;
}

export function renderBoard(
  ctx: CanvasRenderingContext2D,
  params: RenderBoardParams
) {
  const {
    elements,
    previewElement,
    selectedElements,
    marquee,
    zoom,
  } = params;

  for (const element of elements) {
    drawElement(ctx, element);
  }

  if (previewElement) {
    ctx.save();
    ctx.globalAlpha = 0.65;
    drawElement(ctx, previewElement);
    ctx.restore();
  }

  if (selectedElements.length > 0) {
    drawSelection(ctx, selectedElements, zoom);
  }

  if (marquee) {
    drawMarquee(ctx, marquee, zoom);
  }
}
