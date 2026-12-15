import { useEffect } from "react";

import { useBoardStore } from "../store/useBoardStore";
import type { ToolType } from "../types/element";
import { isEditableTarget } from "../utils/keyboard";

const TOOL_KEYS: Record<string, ToolType> = {
  "1": "selection",
  "2": "rectangle",
  "3": "diamond",
  "4": "ellipse",
  "5": "arrow",
  "6": "line",
  "7": "freedraw",
  "8": "text",
  "9": "eraser",
  v: "selection",
  r: "rectangle",
  d: "diamond",
  o: "ellipse",
  a: "arrow",
  l: "line",
  p: "freedraw",
  t: "text",
  e: "eraser",
};

export function useBoardShortcuts() {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;

      const store = useBoardStore.getState();
      const key = event.key.toLowerCase();
      const mod = event.metaKey || event.ctrlKey;

      if (mod) {
        if (event.altKey) return;

        switch (key) {
          case "z":
            event.preventDefault();
            if (event.shiftKey) {
              store.redo();
            } else {
              store.undo();
            }
            return;

          case "y":
            event.preventDefault();
            store.redo();
            return;

          case "c":
            event.preventDefault();
            store.copySelected();
            return;

          case "v":
            event.preventDefault();
            store.pasteClipboard();
            return;

          case "d":
            event.preventDefault();
            store.duplicateSelected();
            return;

          case "a":
            event.preventDefault();
            store.setSelection(
              store.elements.map((element) => element.id)
            );
            return;

          default:
            return;
        }
      }

      if (event.altKey) return;

      if (key === "delete" || key === "backspace") {
        if (store.selectedElementIds.length === 0) return;
        event.preventDefault();
        store.deleteSelected();
        return;
      }

      const tool = TOOL_KEYS[key];
      if (tool) {
        event.preventDefault();
        store.setActiveTool(tool);
      }
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);
}
