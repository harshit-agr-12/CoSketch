import { Maximize, Minus, Plus } from "lucide-react";
import type { RefObject } from "react";

import { useBoardStore } from "../../store/useBoardStore";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  fitViewport,
  zoomAtPoint,
} from "../../canvas/utils/viewport";

interface ZoomControlsProps {
  containerRef: RefObject<HTMLElement | null>;
}

export function ZoomControls({ containerRef }: ZoomControlsProps) {
  const viewport = useBoardStore((state) => state.viewport);
  const setViewport = useBoardStore((state) => state.setViewport);

  function getCenter() {
    const rect = containerRef.current?.getBoundingClientRect();

    if (rect) {
      return { x: rect.width / 2, y: rect.height / 2 };
    }

    return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  }

  function changeZoom(factor: number) {
    const next = zoomAtPoint(viewport, getCenter(), factor);
    if (next !== viewport) setViewport(next);
  }

  function resetZoom() {
    const next = zoomAtPoint(viewport, getCenter(), 1 / viewport.zoom);
    if (next !== viewport) setViewport(next);
  }

  function fitContent() {
    const rect = containerRef.current?.getBoundingClientRect();

    if (!rect) return;

    const elements = useBoardStore.getState().elements;
    setViewport(fitViewport(elements, rect.width, rect.height));
  }

  const canZoomOut = viewport.zoom > MIN_ZOOM + 0.001;
  const canZoomIn = viewport.zoom < MAX_ZOOM - 0.001;

  const buttonClass =
    "flex h-8 w-8 items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div className="absolute bottom-4 right-4 z-20 flex items-center gap-0.5 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg shadow-zinc-900/5 sm:bottom-5 sm:right-5">
      <button
        type="button"
        onClick={() => changeZoom(1 / 1.2)}
        disabled={!canZoomOut}
        className={buttonClass}
        title="Zoom out"
        aria-label="Zoom out"
      >
        <Minus size={16} />
      </button>

      <button
        type="button"
        onClick={resetZoom}
        className="min-w-[3.25rem] rounded-md px-1 py-1 text-xs font-medium tabular-nums text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
        title="Reset zoom to 100%"
        aria-label="Reset zoom to 100%"
      >
        {Math.round(viewport.zoom * 100)}%
      </button>

      <button
        type="button"
        onClick={() => changeZoom(1.2)}
        disabled={!canZoomIn}
        className={buttonClass}
        title="Zoom in"
        aria-label="Zoom in"
      >
        <Plus size={16} />
      </button>

      <div className="mx-0.5 h-5 w-px bg-zinc-200" />

      <button
        type="button"
        onClick={fitContent}
        className={buttonClass}
        title="Zoom to fit"
        aria-label="Zoom to fit"
      >
        <Maximize size={16} />
      </button>
    </div>
  );
}
