import type {
  BoardElement,
  Point,
  ToolType,
} from "../../types/element";

export const DEFAULT_STROKE_COLOR = "#1e1e1e";
export const DEFAULT_BACKGROUND_COLOR = "transparent";
export const DEFAULT_STROKE_WIDTH = 2;
export const DEFAULT_FONT_SIZE = 20;
export const DEFAULT_FONT_FAMILY = "Inter, sans-serif";

export function createElement(
  tool: ToolType,
  start: Point,
  end: Point,
  id: string = crypto.randomUUID()
): BoardElement | null {
  const common = {
    id,
    strokeColor: DEFAULT_STROKE_COLOR,
    backgroundColor: DEFAULT_BACKGROUND_COLOR,
    strokeWidth: DEFAULT_STROKE_WIDTH,
  };

  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);

  const shape = { x, y, width, height };

  switch (tool) {
    case "rectangle":
      return { ...common, ...shape, type: "rectangle" };

    case "ellipse":
      return { ...common, ...shape, type: "ellipse" };

    case "diamond":
      return { ...common, ...shape, type: "diamond" };

    case "line":
    case "arrow":
      return {
        ...common,
        type: tool,
        start: { ...start },
        end: { ...end },
      };

    default:
      return null;
  }
}
