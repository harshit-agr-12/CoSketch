import { useEffect, useMemo, useRef, useState } from "react";

import { useBoardStore } from "../store/useBoardStore";
import { worldToScreen } from "./utils/coordinates";
import { measureText, TEXT_LINE_HEIGHT } from "./utils/text";

export interface TextEditSession {
  mode: "create" | "edit";
  elementId: string | null;
  worldX: number;
  worldY: number;
  initialText: string;
  fontSize: number;
  fontFamily: string;
  color: string;
}

interface TextEditorOverlayProps {
  session: TextEditSession;
  onDraftChange: (value: string) => void;
  onCommit: (value: string) => void;
}

export function TextEditorOverlay({
  session,
  onDraftChange,
  onCommit,
}: TextEditorOverlayProps) {
  const viewport = useBoardStore((state) => state.viewport);
  const [value, setValue] = useState(session.initialText);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    onDraftChange(session.initialText);

    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.focus();
    const end = textarea.value.length;
    textarea.setSelectionRange(end, end);
  }, [session, onDraftChange]);

  const metrics = useMemo(
    () => measureText(value, session.fontSize, session.fontFamily),
    [value, session.fontSize, session.fontFamily]
  );

  const screen = worldToScreen(
    { x: session.worldX, y: session.worldY },
    viewport
  );

  function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onCommit(value);
  }

  function updateValue(next: string) {
    setValue(next);
    onDraftChange(next);
  }

  return (
    <textarea
      ref={textareaRef}
      value={value}
      aria-label="Edit text"
      spellCheck={false}
      wrap="off"
      onChange={(event) => updateValue(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finish();
          return;
        }

        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          finish();
        }
      }}
      onBlur={finish}
      onPointerDown={(event) => event.stopPropagation()}
      className="absolute z-30 m-0 resize-none overflow-hidden border-0 bg-transparent p-0 shadow-none outline-none"
      style={{
        left: screen.x,
        top: screen.y,
        width:
          Math.max(metrics.width, session.fontSize * 0.5) *
            viewport.zoom +
          4,
        height: metrics.height * viewport.zoom,
        fontFamily: session.fontFamily,
        fontSize: session.fontSize * viewport.zoom,
        lineHeight: TEXT_LINE_HEIGHT,
        color: session.color,
        caretColor: session.color,
      }}
    />
  );
}
