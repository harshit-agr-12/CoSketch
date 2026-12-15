import { create } from "zustand";

import {
  cloneElement,
  cloneElementWithNewId,
  translateElement,
} from "../canvas/utils/elements";
import type {
  BoardElement,
  DiamondElement,
  EllipseElement,
  FreeDrawElement,
  LineElement,
  RectangleElement,
  ShapeElement,
  TextElement,
  ToolType,
} from "../types/element";

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

type ElementChanges<T> = Partial<Omit<T, "id" | "type">>;

const HISTORY_LIMIT = 100;
const PASTE_OFFSET = 20;

function pushHistory(
  past: BoardElement[][],
  snapshot: BoardElement[]
): BoardElement[][] {
  const next = [...past, snapshot];

  return next.length > HISTORY_LIMIT
    ? next.slice(next.length - HISTORY_LIMIT)
    : next;
}

function updateElementInState(
  state: BoardState,
  update: (element: BoardElement) => BoardElement
): Partial<BoardState> | BoardState {
  let changed = false;

  const elements = state.elements.map((element) => {
    const updated = update(element);

    if (updated !== element) changed = true;

    return updated;
  });

  if (!changed) return state;

  return {
    elements,
    past: pushHistory(state.past, state.elements),
    future: [],
  };
}

type ShapeBoardElement =
  | RectangleElement
  | EllipseElement
  | DiamondElement;

function applyShapeChanges(
  element: ShapeBoardElement,
  changes: ElementChanges<ShapeElement>
): ShapeBoardElement {
  switch (element.type) {
    case "rectangle":
      return { ...element, ...changes };
    case "ellipse":
      return { ...element, ...changes };
    case "diamond":
      return { ...element, ...changes };
  }
}

export interface BoardState {
  title : string;
  activeTool: ToolType;
  elements: BoardElement[];
  selectedElementIds: string[];
  viewport: Viewport;
  past: BoardElement[][];
  future: BoardElement[][];
  clipboard: BoardElement[];

  setTitle : (newTitle : string)=> void
  setActiveTool: (tool: ToolType) => void;
  setSelection: (ids: string[]) => void;
  addElement: (element: BoardElement) => void;
  addElements: (elements: BoardElement[]) => void;
  replaceElements: (elements: BoardElement[]) => void;
  deleteElements: (ids: string[]) => void;
  deleteSelected: () => void;

  updateShape: (id: string, changes: ElementChanges<ShapeElement>) => void;
  updateText: (id: string, changes: ElementChanges<TextElement>) => void;
  updateFreehand: (
    id: string,
    changes: ElementChanges<FreeDrawElement>
  ) => void;
  updateLineArrow: (
    id: string,
    changes: ElementChanges<LineElement>
  ) => void;

  copySelected: () => void;
  pasteClipboard: () => void;
  duplicateSelected: () => void;

  undo: () => void;
  redo: () => void;
  setViewport: (viewport: Viewport) => void;
}

export const useBoardStore = create<BoardState>((set, get) => ({
  activeTool: "selection",
  elements: [],
  selectedElementIds: [],
  viewport: { x: 0, y: 0, zoom: 1 },
  past: [],
  future: [],
  clipboard: [],
  title : "Untitled Board",

  setTitle: (newTitle) =>
    set((state) => (state.title === newTitle ? state : { title: newTitle })),

  setActiveTool: (tool) =>
    set((state) =>
      state.activeTool === tool ? state : { activeTool: tool }
    ),

  setSelection: (ids) =>
    set((state) => {
      if (
        ids.length === state.selectedElementIds.length &&
        ids.every((id, index) => id === state.selectedElementIds[index])
      ) {
        return state;
      }

      return { selectedElementIds: ids };
    }),

  addElement: (element) =>
    set((state) => ({
      elements: [...state.elements, element],
      past: pushHistory(state.past, state.elements),
      future: [],
    })),

  addElements: (newElements) =>
    set((state) => {
      if (newElements.length === 0) return state;

      return {
        elements: [...state.elements, ...newElements],
        past: pushHistory(state.past, state.elements),
        future: [],
      };
    }),

  replaceElements: (elements) =>
    set((state) => {
      if (elements === state.elements) return state;

      const ids = new Set(elements.map((element) => element.id));

      return {
        elements,
        past: pushHistory(state.past, state.elements),
        future: [],
        selectedElementIds: state.selectedElementIds.filter((id) =>
          ids.has(id)
        ),
      };
    }),

  deleteElements: (ids) =>
    set((state) => {
      if (ids.length === 0) return state;

      const removeIds = new Set(ids);
      const elements = state.elements.filter(
        (element) => !removeIds.has(element.id)
      );

      if (elements.length === state.elements.length) return state;

      return {
        elements,
        past: pushHistory(state.past, state.elements),
        future: [],
        selectedElementIds: state.selectedElementIds.filter(
          (id) => !removeIds.has(id)
        ),
      };
    }),

  deleteSelected: () => {
    const selected = get().selectedElementIds;

    if (selected.length > 0) {
      get().deleteElements(selected);
    }
  },

  updateShape: (id, changes) =>
    set((state) =>
      updateElementInState(state, (element) =>
        element.id === id &&
        (element.type === "rectangle" ||
          element.type === "ellipse" ||
          element.type === "diamond")
          ? applyShapeChanges(element, changes)
          : element
      )
    ),

  updateText: (id, changes) =>
    set((state) =>
      updateElementInState(state, (element) =>
        element.id === id && element.type === "text"
          ? { ...element, ...changes }
          : element
      )
    ),

  updateFreehand: (id, changes) =>
    set((state) =>
      updateElementInState(state, (element) =>
        element.id === id && element.type === "freedraw"
          ? { ...element, ...changes }
          : element
      )
    ),

  updateLineArrow: (id, changes) =>
    set((state) =>
      updateElementInState(state, (element) =>
        element.id === id &&
        (element.type === "line" || element.type === "arrow")
          ? { ...element, ...changes }
          : element
      )
    ),

  copySelected: () =>
    set((state) => {
      if (state.selectedElementIds.length === 0) return state;

      const ids = new Set(state.selectedElementIds);
      const clipboard = state.elements
        .filter((element) => ids.has(element.id))
        .map(cloneElement);

      if (clipboard.length === 0) return state;

      return { clipboard };
    }),

  pasteClipboard: () =>
    set((state) => {
      if (state.clipboard.length === 0) return state;

      const pasted = state.clipboard.map((element) =>
        translateElement(
          cloneElementWithNewId(element),
          PASTE_OFFSET,
          PASTE_OFFSET
        )
      );

      return {
        elements: [...state.elements, ...pasted],
        past: pushHistory(state.past, state.elements),
        future: [],
        selectedElementIds: pasted.map((element) => element.id),
        clipboard: pasted.map(cloneElement),
      };
    }),

  duplicateSelected: () =>
    set((state) => {
      const ids = new Set(state.selectedElementIds);
      const selected = state.elements.filter((element) =>
        ids.has(element.id)
      );

      if (selected.length === 0) return state;

      const duplicates = selected.map((element) =>
        translateElement(
          cloneElementWithNewId(element),
          PASTE_OFFSET,
          PASTE_OFFSET
        )
      );

      return {
        elements: [...state.elements, ...duplicates],
        past: pushHistory(state.past, state.elements),
        future: [],
        selectedElementIds: duplicates.map((element) => element.id),
      };
    }),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) return state;

      const previous = state.past[state.past.length - 1]!;
      const past = state.past.slice(0, -1);
      const future = [state.elements, ...state.future].slice(
        0,
        HISTORY_LIMIT
      );
      const ids = new Set(previous.map((element) => element.id));

      return {
        elements: previous,
        past,
        future,
        selectedElementIds: state.selectedElementIds.filter((id) =>
          ids.has(id)
        ),
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) return state;

      const next = state.future[0]!;
      const future = state.future.slice(1);
      const past = pushHistory(state.past, state.elements);
      const ids = new Set(next.map((element) => element.id));

      return {
        elements: next,
        past,
        future,
        selectedElementIds: state.selectedElementIds.filter((id) =>
          ids.has(id)
        ),
      };
    }),

  setViewport: (viewport) =>
    set((state) =>
      state.viewport.x === viewport.x &&
      state.viewport.y === viewport.y &&
      state.viewport.zoom === viewport.zoom
        ? state
        : { viewport }
    ),
}));
