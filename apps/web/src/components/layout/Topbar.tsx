import { ChevronDown, Cloud, Redo2, Undo2 } from "lucide-react";

import { useBoardStore } from "../../store/useBoardStore";

export function Topbar() {
  const canUndo = useBoardStore((state) => state.past.length > 0);
  const canRedo = useBoardStore((state) => state.future.length > 0);
  const undo = useBoardStore((state) => state.undo);
  const redo = useBoardStore((state) => state.redo);
  const title = useBoardStore((state) => state.title);


  const state = useBoardStore.getState();

  const onkeyDown = (e: any) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.currentTarget.blur();
    }
    if (e.key === "Enter") {
      e.preventDefault();
      e.currentTarget.blur();
    }
  }


  const updateTitle =  (e: any) =>  state.setTitle(e.currentTarget.textContent || "")

  const actionButtonClass =
    "flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900 active:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <header className="flex h-14 shrink-0 select-none items-center justify-between border-b border-zinc-200 bg-white px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-500 font-bold text-white">
          <img src="/icon.svg" alt="Logo" className="h-4 w-4" />
        </div>

        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-zinc-900" contentEditable
            suppressContentEditableWarning
            onBlur={updateTitle}
            onKeyDown={onkeyDown}
          >
            {title}
          </div>
          <div className="hidden text-xs text-zinc-400 sm:block">
            Personal workspace
          </div>
        </div>

        <ChevronDown size={15} className="hidden shrink-0 text-zinc-400 sm:block" />
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-0.5 rounded-lg border border-zinc-200 bg-white p-0.5">
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            className={actionButtonClass}
            title="Undo (Ctrl/Cmd + Z)"
            aria-label="Undo"
          >
            <Undo2 size={16} />
          </button>

          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            className={actionButtonClass}
            title="Redo (Ctrl/Cmd + Shift + Z)"
            aria-label="Redo"
          >
            <Redo2 size={16} />
          </button>
        </div>

        <div className="hidden items-center gap-1.5 text-xs text-zinc-500 md:flex">
          <Cloud size={15} />
          Local board
        </div>
      </div>
    </header>
  );
}
