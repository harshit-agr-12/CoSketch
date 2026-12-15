import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Minus,
  MousePointer2,
  Pencil,
  Square,
  Type,
} from "lucide-react";
import type { ElementType } from "react";

import { useBoardStore } from "../../store/useBoardStore";
import type { ToolType } from "../../types/element";

interface ToolDefinition {
  id: ToolType;
  label: string;
  icon: ElementType;
  shortcut: string;
}

const tools: ToolDefinition[] = [
  { id: "selection", label: "Select", icon: MousePointer2, shortcut: "1" },
  { id: "rectangle", label: "Rectangle", icon: Square, shortcut: "2" },
  { id: "diamond", label: "Diamond", icon: Diamond, shortcut: "3" },
  { id: "ellipse", label: "Ellipse", icon: Circle, shortcut: "4" },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight, shortcut: "5" },
  { id: "line", label: "Line", icon: Minus, shortcut: "6" },
  { id: "freedraw", label: "Draw", icon: Pencil, shortcut: "7" },
  { id: "text", label: "Text", icon: Type, shortcut: "8" },
  { id: "eraser", label: "Eraser", icon: Eraser, shortcut: "9" },
];

export function Toolbar() {
  const activeTool = useBoardStore((state) => state.activeTool);
  const setActiveTool = useBoardStore((state) => state.setActiveTool);

  return (
    <div
      className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg shadow-zinc-900/5 sm:gap-1 sm:p-2"
      role="toolbar"
      aria-label="Drawing tools"
    >
      {tools.map(({ id, label, icon: Icon, shortcut }) => {
        const isActive = activeTool === id;

        return (
          <button
            key={id}
            type="button"
            aria-label={`${label} (${shortcut})`}
            aria-pressed={isActive}
            onClick={() => setActiveTool(id)}
            className={`group relative flex h-9 w-9 items-center justify-center rounded-lg transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-1 sm:h-10 sm:w-10 ${
              isActive
                ? "bg-violet-100 text-violet-700 shadow-sm ring-1 ring-violet-200"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200"
            }`}
          >
            <Icon size={18} strokeWidth={1.8} />

            <span
              role="tooltip"
              className="pointer-events-none absolute left-1/2 top-full z-30 mt-2 hidden -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11px] font-medium text-white shadow-lg group-hover:flex group-focus-visible:flex"
            >
              {label}
              <span className="rounded bg-white/15 px-1 text-[10px] font-semibold text-white/75">
                {shortcut}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
