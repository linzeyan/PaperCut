export type Point = { x: number; y: number };

export type Polygon = { vertices: Point[] };

export type FoldSide = "positive" | "negative";

export type FoldStep = {
  type: "fold";
  line: { p1: Point; p2: Point };
  side: FoldSide;
};

export type CutShape = "freehand" | "polygon" | "rect" | "circle";

export type CutStep = {
  type: "cut";
  shape: CutShape;
  paths: Polygon[];
};

export type Step = FoldStep | CutStep;

export type Tool = "fold" | "crease" | CutShape;

export type PaperSize = { width: number; height: number };

export type Scenario = {
  version: 1;
  paper: PaperSize;
  steps: Step[];
};

export type SkipReason = "misses" | "tooThick";

export type Layer = { path: string; back: boolean };

export type Replay = {
  layers: Layer[];
  hull: Point[];
  unfolded: string;
  skipped: { index: number; reason: SkipReason }[];
};
