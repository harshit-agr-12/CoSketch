export type ToolType =
  | "selection"
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "line"
  | "arrow"
  | "freedraw"
  | "text"
  | "eraser";

export interface Point {
  x: number;
  y: number;
}

export interface BaseElement {
  id: string;
  strokeColor: string;
  backgroundColor: string;
  strokeWidth: number;
}

export interface ShapeElement extends BaseElement {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RectangleElement extends ShapeElement {
  type: "rectangle";
}

export interface EllipseElement extends ShapeElement {
  type: "ellipse";
}

export interface DiamondElement extends ShapeElement {
  type: "diamond";
}

export interface LineElement extends BaseElement {
  type: "line" | "arrow";
  start: Point;
  end: Point;
}

export interface FreeDrawElement extends BaseElement {
  type: "freedraw";
  points: Point[];
}

export interface TextElement extends BaseElement {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
  fontFamily: string;
}

export type BoardElement =
  | RectangleElement
  | EllipseElement
  | DiamondElement
  | LineElement
  | FreeDrawElement
  | TextElement;