export type Point = { x: number; y: number };

export type Polygon = { vertices: Point[] };

export type FoldSide = "positive" | "negative";
export type FoldKind = "mountain" | "valley";

export type FoldStep = {
  type: "fold";
  line: { p1: Point; p2: Point };
  side: FoldSide;
  kind: FoldKind;
};

export type CutStep = {
  type: "cut";
  paths: Polygon[];
};

export type Step = FoldStep | CutStep;

export type Scenario = {
  version: 1;
  paper: { width: number; height: number };
  steps: Step[];
};

export type ReplayOptions = {
  int_scale: number;
  simplify_epsilon: number;
};

export type ReplayResult = {
  folded_silhouette: Polygon[];
  unfolded_result: Polygon[];
  piece_count: number;
};

export type StepPreviewResult = {
  folded_silhouette: Polygon[];
};

export type CoreError = {
  code:
    | "INVALID_FOLD_LINE"
    | "CUT_SELF_INTERSECTION"
    | "DEGENERATE_POLYGON"
    | "NUMERIC_OVERFLOW"
    | "INTERNAL_GEOMETRY_ERROR";
  message: string;
  step_index: number | null;
};
