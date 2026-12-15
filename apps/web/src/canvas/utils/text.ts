export const TEXT_LINE_HEIGHT = 1.25;

let measureContext: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;

  if (!measureContext) {
    measureContext = document.createElement("canvas").getContext("2d");
  }

  return measureContext;
}

export function getTextFont(fontSize: number, fontFamily: string): string {
  return `${fontSize}px ${fontFamily}`;
}

export interface TextMetricsResult {
  width: number;
  height: number;
}

export function measureText(
  text: string,
  fontSize: number,
  fontFamily: string
): TextMetricsResult {
  const lines = text.split("\n");
  const lineCount = Math.max(lines.length, 1);
  const height = lineCount * fontSize * TEXT_LINE_HEIGHT;

  const ctx = getMeasureContext();

  if (!ctx) {
    const longestLine = lines.reduce(
      (longest, line) => Math.max(longest, line.length),
      0
    );

    return { width: longestLine * fontSize * 0.6, height };
  }

  ctx.font = getTextFont(fontSize, fontFamily);

  let width = 0;

  for (const line of lines) {
    width = Math.max(width, ctx.measureText(line).width);
  }

  return { width, height };
}
