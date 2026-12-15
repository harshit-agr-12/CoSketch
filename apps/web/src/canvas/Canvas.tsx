import { useCallback, useEffect, useRef, useState } from "react";
import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";

import { useBoardStore, type Viewport } from "../store/useBoardStore";
import type {
  BoardElement,
  FreeDrawElement,
  LineElement,
  Point,
  TextElement,
  ToolType,
} from "../types/element";
import { isEditableTarget } from "../utils/keyboard";

import { drawGrid, renderBoard } from "./renderer/render";
import { TextEditorOverlay, type TextEditSession } from "./TextEditorOverlay";
import { screenToWorld } from "./utils/coordinates";
import {
  DEFAULT_BACKGROUND_COLOR,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  DEFAULT_STROKE_COLOR,
  DEFAULT_STROKE_WIDTH,
  createElement,
} from "./utils/create-element";
import {
  cloneElement,
  getElementsBounds,
  getSelectionHandles,
  transformElementBetweenBounds,
  translateElement,
} from "./utils/elements";
import {
  normalizeBounds,
  resizeBoundsFromHandle,
  type Bounds,
  type SelectionHandle,
} from "./utils/geometry";
import { getElementAtPosition, getElementsInBounds } from "./utils/hit-test";
import { zoomAtPoint } from "./utils/viewport";

type DrawTool = "rectangle" | "ellipse" | "diamond" | "line" | "arrow";

function isDrawTool(tool: ToolType): tool is DrawTool {
  return (
    tool === "rectangle" ||
    tool === "ellipse" ||
    tool === "diamond" ||
    tool === "line" ||
    tool === "arrow"
  );
}

function hasMeaningfulSize(element: BoardElement): boolean {
  switch (element.type) {
    case "rectangle":
    case "ellipse":
    case "diamond":
      return element.width >= 1 && element.height >= 1;

    case "line":
    case "arrow":
      return (
        Math.hypot(
          element.end.x - element.start.x,
          element.end.y - element.start.y
        ) >= 1
      );

    default:
      return true;
  }
}

interface BaseInteraction {
  pointerId: number;
}

interface DrawingInteraction extends BaseInteraction {
  kind: "drawing";
  tool: DrawTool;
  start: Point;
  id: string;
}

interface FreeDrawInteraction extends BaseInteraction {
  kind: "freedraw";
  id: string;
  points: Point[];
}

interface MovingInteraction extends BaseInteraction {
  kind: "moving";
  start: Point;
  originals: BoardElement[];
  moved: boolean;
}

interface ResizingInteraction extends BaseInteraction {
  kind: "resizing";
  handle: SelectionHandle;
  startBounds: Bounds;
  originals: BoardElement[];
}

interface SelectingInteraction extends BaseInteraction {
  kind: "selecting";
  start: Point;
  current: Point;
  baseSelection: string[];
  moved: boolean;
}

interface ErasingInteraction extends BaseInteraction {
  kind: "erasing";
  erasedIds: Set<string>;
}

interface PanningInteraction extends BaseInteraction {
  kind: "panning";
  startScreen: Point;
  originalViewport: Viewport;
  nextViewport: Viewport;
}

type Interaction =
  | DrawingInteraction
  | FreeDrawInteraction
  | MovingInteraction
  | ResizingInteraction
  | SelectingInteraction
  | ErasingInteraction
  | PanningInteraction;

interface CanvasProps {
  containerRef: RefObject<HTMLElement | null>;
}

export function Canvas({ containerRef }: CanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const interactionRef = useRef<Interaction | null>(null);
  const previewElementRef = useRef<BoardElement | null>(null);
  const previewElementsRef = useRef<BoardElement[] | null>(null);
  const marqueeRef = useRef<Bounds | null>(null);
  const panViewportRef = useRef<Viewport | null>(null);
  const editingElementIdRef = useRef<string | null>(null);
  const spacePressedRef = useRef(false);
  const sizeRef = useRef({ width: 0, height: 0 });
  const rafRef = useRef<number | null>(null);

  const textEditRef = useRef<TextEditSession | null>(null);
  const textDraftRef = useRef("");

  const [textEdit, setTextEdit] = useState<TextEditSession | null>(null);
  const [isSpacePressed, setIsSpacePressed] = useState(false);

  const activeTool = useBoardStore((state) => state.activeTool);

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height } = sizeRef.current;
    if (width <= 0 || height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    const pixelWidth = Math.round(width * dpr);
    const pixelHeight = Math.round(height * dpr);

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);

    const state = useBoardStore.getState();
    const viewport = panViewportRef.current ?? state.viewport;

    ctx.setTransform(
      dpr * viewport.zoom,
      0,
      0,
      dpr * viewport.zoom,
      dpr * viewport.x,
      dpr * viewport.y
    );

    drawGrid(ctx, viewport, width, height);

    const editingId = editingElementIdRef.current;
    const previewElements = previewElementsRef.current;

    const elements = (previewElements ?? state.elements).filter(
      (element) => element.id !== editingId
    );

    const selectedIds = new Set(state.selectedElementIds);
    const selectedElements = elements.filter((element) =>
      selectedIds.has(element.id)
    );

    renderBoard(ctx, {
      elements,
      previewElement: previewElements
        ? null
        : previewElementRef.current,
      selectedElements,
      marquee: marqueeRef.current,
      zoom: viewport.zoom,
    });
  }, []);

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;

    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      renderCanvas();
    });
  }, [renderCanvas]);

  const cancelInteraction = useCallback(() => {
    const interaction = interactionRef.current;
    const canvas = canvasRef.current;

    if (interaction && canvas) {
      try {
        if (canvas.hasPointerCapture(interaction.pointerId)) {
          canvas.releasePointerCapture(interaction.pointerId);
        }
      } catch {
        // Pointer capture may already be released.
      }
    }

    interactionRef.current = null;
    previewElementRef.current = null;
    previewElementsRef.current = null;
    marqueeRef.current = null;
    panViewportRef.current = null;

    if (interaction?.kind === "selecting") {
      useBoardStore.getState().setSelection(interaction.baseSelection);
    }

    scheduleRender();
  }, [scheduleRender]);

  const startTextEdit = useCallback(
    (session: TextEditSession) => {
      if (textEditRef.current) return;

      textDraftRef.current = session.initialText;
      textEditRef.current = session;
      editingElementIdRef.current = session.elementId;
      setTextEdit(session);
      scheduleRender();
    },
    [scheduleRender]
  );

  const startNewText = useCallback(
    (point: Point) => {
      startTextEdit({
        mode: "create",
        elementId: null,
        worldX: point.x,
        worldY: point.y,
        initialText: "",
        fontSize: DEFAULT_FONT_SIZE,
        fontFamily: DEFAULT_FONT_FAMILY,
        color: DEFAULT_STROKE_COLOR,
      });
    },
    [startTextEdit]
  );

  const startEditingText = useCallback(
    (element: TextElement) => {
      startTextEdit({
        mode: "edit",
        elementId: element.id,
        worldX: element.x,
        worldY: element.y,
        initialText: element.text,
        fontSize: element.fontSize,
        fontFamily: element.fontFamily,
        color: element.strokeColor,
      });
    },
    [startTextEdit]
  );

  const handleDraftChange = useCallback((value: string) => {
    textDraftRef.current = value;
  }, []);

  const finishTextEdit = useCallback((value?: string) => {
    const session = textEditRef.current;
    if (!session) return;

    const text = value ?? textDraftRef.current;

    textEditRef.current = null;
    textDraftRef.current = "";
    editingElementIdRef.current = null;
    setTextEdit(null);
    scheduleRender();

    const store = useBoardStore.getState();
    const trimmed = text.trim();

    if (session.mode === "create") {
      if (trimmed.length === 0) return;

      const element: TextElement = {
        id: crypto.randomUUID(),
        type: "text",
        x: session.worldX,
        y: session.worldY,
        text,
        fontSize: session.fontSize,
        fontFamily: session.fontFamily,
        strokeColor: session.color,
        backgroundColor: DEFAULT_BACKGROUND_COLOR,
        strokeWidth: DEFAULT_STROKE_WIDTH,
      };

      store.addElement(element);
      store.setSelection([element.id]);
      store.setActiveTool("selection");
      return;
    }

    if (!session.elementId) return;

    if (trimmed.length === 0) {
      store.deleteElements([session.elementId]);
    } else {
      store.updateText(session.elementId, { text });
    }
  }, [scheduleRender]);

  // Store subscription
  useEffect(() => {
    const unsubscribe = useBoardStore.subscribe(scheduleRender);
    scheduleRender();

    return () => {
      unsubscribe();

      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [scheduleRender]);

  // Canvas dimensions
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function updateSize() {
      const rect = container!.getBoundingClientRect();
      sizeRef.current = { width: rect.width, height: rect.height };
      scheduleRender();
    }

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    window.addEventListener("resize", updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, [containerRef, scheduleRender]);

  // Wheel zooming
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    function handleWheel(event: WheelEvent) {
      event.preventDefault();

      const rect = container!.getBoundingClientRect();
      const point = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };

      const delta =
        event.deltaMode === 1
          ? event.deltaY * 16
          : event.deltaMode === 2
            ? event.deltaY * rect.height
            : event.deltaY;

      const zoomFactor = Math.exp(-delta * 0.0015);
      const current = useBoardStore.getState().viewport;
      const next = zoomAtPoint(current, point, zoomFactor);

      if (next !== current) {
        useBoardStore.getState().setViewport(next);
      }
    }

    container.addEventListener("wheel", handleWheel, { passive: false });

    return () => {
      container.removeEventListener("wheel", handleWheel);
    };
  }, [containerRef]);

  // Space to pan, Escape to cancel/deselect
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (isEditableTarget(event.target)) return;

      if (event.code === "Space") {
        event.preventDefault();

        if (!event.repeat) {
          spacePressedRef.current = true;
          setIsSpacePressed(true);
        }
        return;
      }

      if (event.key === "Escape") {
        if (interactionRef.current) {
          event.preventDefault();
          cancelInteraction();
          return;
        }

        const store = useBoardStore.getState();

        if (store.selectedElementIds.length > 0) {
          event.preventDefault();
          store.setSelection([]);
          return;
        }

        if (store.activeTool !== "selection") {
          event.preventDefault();
          store.setActiveTool("selection");
        }
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") {
        if (spacePressedRef.current) {
          event.preventDefault();
        }
        spacePressedRef.current = false;
        setIsSpacePressed(false);
      }
    }

    function handleBlur() {
      if (!spacePressedRef.current) return;
      spacePressedRef.current = false;
      setIsSpacePressed(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
    };
  }, [cancelInteraction]);

  // Keep editing element hidden while text overlay is open
  useEffect(() => {
    editingElementIdRef.current = textEdit?.elementId ?? null;
    scheduleRender();
  }, [textEdit, scheduleRender]);

  function getScreenPoint(
    event: ReactPointerEvent<HTMLCanvasElement>
  ): Point {
    const rect = event.currentTarget.getBoundingClientRect();

    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  }

  function getWorldPoint(
    event: ReactPointerEvent<HTMLCanvasElement>,
    viewport: Viewport
  ): Point {
    return screenToWorld(getScreenPoint(event), viewport);
  }

  function beginInteraction(
    event: ReactPointerEvent<HTMLCanvasElement>,
    interaction: Interaction
  ) {
    interactionRef.current = interaction;

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is not always available (e.g. synthetic events).
    }
  }

  function handlePointerDown(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    if (event.button === 2) return;

    event.preventDefault();

    if (textEditRef.current) {
      finishTextEdit();
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    const state = useBoardStore.getState();
    const viewport = state.viewport;
    const screenPoint = getScreenPoint(event);

    if (spacePressedRef.current || event.button === 1) {
      beginInteraction(event, {
        kind: "panning",
        pointerId: event.pointerId,
        startScreen: screenPoint,
        originalViewport: viewport,
        nextViewport: viewport,
      });
      return;
    }

    if (event.button !== 0) return;

    const point = getWorldPoint(event, viewport);
    const tool = state.activeTool;

    if (isDrawTool(tool)) {
      beginInteraction(event, {
        kind: "drawing",
        pointerId: event.pointerId,
        tool,
        start: point,
        id: crypto.randomUUID(),
      });
      return;
    }

    if (tool === "freedraw") {
      const interaction: FreeDrawInteraction = {
        kind: "freedraw",
        pointerId: event.pointerId,
        id: crypto.randomUUID(),
        points: [point],
      };

      beginInteraction(event, interaction);

      previewElementRef.current = {
        id: interaction.id,
        type: "freedraw",
        points: interaction.points,
        strokeColor: DEFAULT_STROKE_COLOR,
        backgroundColor: DEFAULT_BACKGROUND_COLOR,
        strokeWidth: DEFAULT_STROKE_WIDTH,
      };
      scheduleRender();
      return;
    }

    if (tool === "text") {
      const hit = getElementAtPosition(
        point,
        state.elements,
        4 / viewport.zoom
      );

      if (hit && hit.type === "text") {
        startEditingText(hit);
      } else {
        startNewText(point);
      }
      return;
    }

    if (tool === "eraser") {
      const interaction: ErasingInteraction = {
        kind: "erasing",
        pointerId: event.pointerId,
        erasedIds: new Set(),
      };

      beginInteraction(event, interaction);

      const hit = getElementAtPosition(
        point,
        state.elements,
        8 / viewport.zoom
      );

      if (hit) {
        interaction.erasedIds.add(hit.id);
        previewElementsRef.current = state.elements.filter(
          (element) => !interaction.erasedIds.has(element.id)
        );
        scheduleRender();
      }
      return;
    }

    if (tool !== "selection") return;

    const selectionTolerance = 4 / viewport.zoom;
    const handleTolerance = 10 / viewport.zoom;

    const selectedElements = state.elements.filter((element) =>
      state.selectedElementIds.includes(element.id)
    );

    if (selectedElements.length > 0) {
      const handles = getSelectionHandles(selectedElements);
      let closestHandle: SelectionHandle | null = null;
      let closestDistance = Infinity;

      for (const { handle, point: handlePoint } of handles) {
        const distance = Math.hypot(
          point.x - handlePoint.x,
          point.y - handlePoint.y
        );

        if (distance <= handleTolerance && distance < closestDistance) {
          closestDistance = distance;
          closestHandle = handle;
        }
      }

      if (closestHandle) {
        const bounds = getElementsBounds(selectedElements);

        if (bounds) {
          beginInteraction(event, {
            kind: "resizing",
            pointerId: event.pointerId,
            handle: closestHandle,
            startBounds: bounds,
            originals: selectedElements.map(cloneElement),
          });
          return;
        }
      }
    }

    const hit = getElementAtPosition(
      point,
      state.elements,
      selectionTolerance
    );

    if (!hit) {
      const baseSelection = event.shiftKey
        ? state.selectedElementIds
        : [];

      if (!event.shiftKey) {
        state.setSelection([]);
      }

      beginInteraction(event, {
        kind: "selecting",
        pointerId: event.pointerId,
        start: point,
        current: point,
        baseSelection,
        moved: false,
      });
      return;
    }

    let nextSelection: string[];

    if (event.shiftKey) {
      if (state.selectedElementIds.includes(hit.id)) {
        nextSelection = state.selectedElementIds.filter(
          (id) => id !== hit.id
        );
        state.setSelection(nextSelection);
        return;
      }

      nextSelection = [...state.selectedElementIds, hit.id];
      state.setSelection(nextSelection);
    } else if (state.selectedElementIds.includes(hit.id)) {
      nextSelection = state.selectedElementIds;
    } else {
      nextSelection = [hit.id];
      state.setSelection(nextSelection);
    }

    const selectedSet = new Set(nextSelection);
    const originals = state.elements.filter((element) =>
      selectedSet.has(element.id)
    );

    beginInteraction(event, {
      kind: "moving",
      pointerId: event.pointerId,
      start: point,
      originals: originals.map(cloneElement),
      moved: false,
    });
  }

  function handlePointerMove(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    const interaction = interactionRef.current;
    if (!interaction) return;

    const viewport = useBoardStore.getState().viewport;
    const screenPoint = getScreenPoint(event);

    if (interaction.kind === "panning") {
      const dx = screenPoint.x - interaction.startScreen.x;
      const dy = screenPoint.y - interaction.startScreen.y;

      const nextViewport: Viewport = {
        x: interaction.originalViewport.x + dx,
        y: interaction.originalViewport.y + dy,
        zoom: interaction.originalViewport.zoom,
      };

      interaction.nextViewport = nextViewport;
      panViewportRef.current = nextViewport;
      scheduleRender();
      return;
    }

    const point = screenToWorld(screenPoint, viewport);

    if (interaction.kind === "freedraw") {
      const minDistance = 1 / viewport.zoom;
      const rect = event.currentTarget.getBoundingClientRect();
      const nativeEvent = event.nativeEvent;
      const coalesced =
        typeof nativeEvent.getCoalescedEvents === "function"
          ? nativeEvent.getCoalescedEvents()
          : [];

      const samples =
        coalesced.length > 0
          ? coalesced
          : [
              {
                clientX: event.clientX,
                clientY: event.clientY,
              },
            ];

      let addedPoint = false;

      for (const sample of samples) {
        const samplePoint = screenToWorld(
          {
            x: sample.clientX - rect.left,
            y: sample.clientY - rect.top,
          },
          viewport
        );

        const lastPoint =
          interaction.points[interaction.points.length - 1];

        if (
          lastPoint &&
          Math.hypot(
            samplePoint.x - lastPoint.x,
            samplePoint.y - lastPoint.y
          ) < minDistance
        ) {
          continue;
        }

        interaction.points.push(samplePoint);
        addedPoint = true;
      }

      if (!addedPoint) return;

      const preview: FreeDrawElement = {
        id: interaction.id,
        type: "freedraw",
        points: interaction.points,
        strokeColor: DEFAULT_STROKE_COLOR,
        backgroundColor: DEFAULT_BACKGROUND_COLOR,
        strokeWidth: DEFAULT_STROKE_WIDTH,
      };

      previewElementRef.current = preview;
      scheduleRender();
      return;
    }

    if (interaction.kind === "drawing") {
      previewElementRef.current = createElement(
        interaction.tool,
        interaction.start,
        point,
        interaction.id
      );
      scheduleRender();
      return;
    }

    if (interaction.kind === "moving") {
      const dx = point.x - interaction.start.x;
      const dy = point.y - interaction.start.y;

      if (!interaction.moved) {
        if (Math.hypot(dx, dy) < 2 / viewport.zoom) return;
        interaction.moved = true;
      }

      const originalsById = new Map(
        interaction.originals.map((element) => [element.id, element])
      );

      previewElementsRef.current = useBoardStore
        .getState()
        .elements.map((element) => {
          const original = originalsById.get(element.id);
          return original
            ? translateElement(original, dx, dy)
            : element;
        });

      scheduleRender();
      return;
    }

    if (interaction.kind === "resizing") {
      const storeElements = useBoardStore.getState().elements;

      if (
        (interaction.handle === "start" ||
          interaction.handle === "end") &&
        interaction.originals.length === 1
      ) {
        const original = interaction.originals[0];

        if (
          !original ||
          (original.type !== "line" && original.type !== "arrow")
        ) {
          return;
        }

        const resized: LineElement =
          interaction.handle === "start"
            ? { ...original, start: { ...point } }
            : { ...original, end: { ...point } };

        previewElementsRef.current = storeElements.map((element) =>
          element.id === original.id ? resized : element
        );
        scheduleRender();
        return;
      }

      if (
        interaction.handle === "start" ||
        interaction.handle === "end"
      ) {
        return;
      }

      const newBounds = resizeBoundsFromHandle(
        interaction.startBounds,
        interaction.handle,
        point,
        1
      );

      const originalsById = new Map(
        interaction.originals.map((element) => [element.id, element])
      );

      previewElementsRef.current = storeElements.map((element) => {
        const original = originalsById.get(element.id);

        return original
          ? transformElementBetweenBounds(
              original,
              interaction.startBounds,
              newBounds
            )
          : element;
      });

      scheduleRender();
      return;
    }

    if (interaction.kind === "selecting") {
      interaction.current = point;

      if (
        !interaction.moved &&
        Math.hypot(
          point.x - interaction.start.x,
          point.y - interaction.start.y
        ) >=
          2 / viewport.zoom
      ) {
        interaction.moved = true;
      }

      marqueeRef.current = interaction.moved
        ? normalizeBounds(interaction.start, point)
        : null;
      scheduleRender();
      return;
    }

    if (interaction.kind === "erasing") {
      const storeElements = useBoardStore.getState().elements;
      const remaining = storeElements.filter(
        (element) => !interaction.erasedIds.has(element.id)
      );

      const hit = getElementAtPosition(
        point,
        remaining,
        8 / viewport.zoom
      );

      if (hit) {
        interaction.erasedIds.add(hit.id);
        previewElementsRef.current = storeElements.filter(
          (element) => !interaction.erasedIds.has(element.id)
        );
        scheduleRender();
      }
    }
  }

  function handlePointerUp(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    const interaction = interactionRef.current;
    if (!interaction) return;

    const store = useBoardStore.getState();

    switch (interaction.kind) {
      case "drawing": {
        const preview = previewElementRef.current;

        if (preview && hasMeaningfulSize(preview)) {
          store.addElement(preview);
          store.setSelection([preview.id]);
        }
        break;
      }

      case "freedraw": {
        if (interaction.points.length > 0) {
          const element: FreeDrawElement = {
            id: interaction.id,
            type: "freedraw",
            points: [...interaction.points],
            strokeColor: DEFAULT_STROKE_COLOR,
            backgroundColor: DEFAULT_BACKGROUND_COLOR,
            strokeWidth: DEFAULT_STROKE_WIDTH,
          };

          store.addElement(element);
          store.setSelection([element.id]);
        }
        break;
      }

      case "moving": {
        const preview = previewElementsRef.current;

        if (interaction.moved && preview) {
          store.replaceElements(preview);
        }
        break;
      }

      case "resizing": {
        const preview = previewElementsRef.current;

        if (preview) {
          store.replaceElements(preview);
        }
        break;
      }

      case "selecting": {
        if (interaction.moved) {
          const marquee = normalizeBounds(
            interaction.start,
            interaction.current
          );

          const insideIds = getElementsInBounds(
            store.elements,
            marquee
          ).map((element) => element.id);

          const combined = [...interaction.baseSelection];

          for (const id of insideIds) {
            if (!combined.includes(id)) combined.push(id);
          }

          store.setSelection(combined);
        }
        break;
      }

      case "erasing": {
        const erasedIds = [...interaction.erasedIds];

        if (erasedIds.length > 0) {
          store.deleteElements(erasedIds);
        }
        break;
      }

      case "panning": {
        store.setViewport(interaction.nextViewport);
        break;
      }
    }

    interactionRef.current = null;
    previewElementRef.current = null;
    previewElementsRef.current = null;
    marqueeRef.current = null;
    panViewportRef.current = null;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture may already be released.
    }

    scheduleRender();
  }

  function handlePointerCancel(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    cancelInteraction();

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Pointer capture may already be released.
    }
  }

  function handleLostPointerCapture() {
    if (interactionRef.current) {
      cancelInteraction();
    }
  }

  function handleDoubleClick(
    event: ReactMouseEvent<HTMLCanvasElement>
  ) {
    if (textEditRef.current) return;

    const state = useBoardStore.getState();
    if (state.activeTool !== "selection") return;

    const viewport = state.viewport;
    const rect = event.currentTarget.getBoundingClientRect();
    const point = screenToWorld(
      { x: event.clientX - rect.left, y: event.clientY - rect.top },
      viewport
    );

    const hit = getElementAtPosition(
      point,
      state.elements,
      4 / viewport.zoom
    );

    if (hit && hit.type === "text") {
      event.preventDefault();
      startEditingText(hit);
    } else if (!hit) {
      event.preventDefault();
      startNewText(point);
    }
  }

  const cursor = isSpacePressed
    ? "grab"
    : activeTool === "selection"
      ? "default"
      : activeTool === "text"
        ? "text"
        : "crosshair";

  return (
    <main
      ref={containerRef}
      className="relative min-h-0 flex-1 touch-none select-none overflow-hidden bg-[#f8f8f7]"
      onContextMenu={(event) => event.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 h-full w-full"
        style={{ touchAction: "none", cursor }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onDoubleClick={handleDoubleClick}
      />

      {textEdit && (
        <TextEditorOverlay
          key={`${textEdit.mode}-${textEdit.elementId ?? "new"}`}
          session={textEdit}
          onDraftChange={handleDraftChange}
          onCommit={finishTextEdit}
        />
      )}

      <div className="pointer-events-none absolute bottom-5 left-5 hidden rounded-lg border border-zinc-200 bg-white/90 px-3 py-2 text-xs text-zinc-500 shadow-sm backdrop-blur-sm md:block">
        Space + drag to pan · Scroll to zoom
      </div>
    </main>
  );
}
