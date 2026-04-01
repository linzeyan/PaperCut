import { type MouseEvent, useEffect, useMemo, useState } from "react";
import { appendCutStep, appendFoldStep, createEmptyScenario, removeStep } from "./domain/commands";
import type {
  CutStep,
  FoldKind,
  FoldSide,
  FoldStep,
  Point,
  ReplayResult,
  Scenario,
} from "./domain/types";
import { downloadTextFile, scenarioToJson, unfoldedPolygonsToSvg } from "./export/files";
import { replayScenario } from "./geometry/facade";
import {
  circleToPolygon,
  ensureSimpleClosedPolygon,
  freehandToPolygon,
  rectToPolygon,
} from "./geometry/normalize";
import { detectLocale, t, type Locale } from "./i18n";
import { combinePolygonsToSvgPath, polygonsToSvgPaths } from "./render/svgPath";

const DEMO_FOLD: FoldStep = {
  type: "fold",
  line: { p1: { x: 150, y: 0 }, p2: { x: 150, y: 300 } },
  side: "positive",
  kind: "valley",
};

const DEMO_CUT: CutStep = {
  type: "cut",
  paths: [rectToPolygon(120, 120, 60, 60)],
};

type InteractionMode =
  | "idle"
  | "pickFoldP1"
  | "pickFoldP2"
  | "drawRectCut"
  | "drawFreehandCut"
  | "drawPolygonCut";

export default function App(): JSX.Element {
  const [locale, setLocale] = useState<Locale>(() => detectLocale());
  const [paperForm, setPaperForm] = useState({
    width: 300,
    height: 300,
  });
  const [historyState, setHistoryState] = useState<{
    snapshots: Scenario[];
    cursor: number;
  }>(() => ({
    snapshots: [createEmptyScenario(300, 300)],
    cursor: 0,
  }));
  const [result, setResult] = useState<ReplayResult | null>(null);
  const [error, setError] = useState<string>("");
  const [foldForm, setFoldForm] = useState<{
    p1x: number;
    p1y: number;
    p2x: number;
    p2y: number;
    side: FoldSide;
    kind: FoldKind;
  }>({
    p1x: 150,
    p1y: 0,
    p2x: 150,
    p2y: 300,
    side: "positive",
    kind: "valley",
  });
  const [rectCutForm, setRectCutForm] = useState<{
    x: number;
    y: number;
    w: number;
    h: number;
  }>({
    x: 120,
    y: 120,
    w: 60,
    h: 60,
  });
  const [circleCutForm, setCircleCutForm] = useState<{
    cx: number;
    cy: number;
    r: number;
    segments: number;
  }>({
    cx: 150,
    cy: 150,
    r: 30,
    segments: 24,
  });
  const [mode, setMode] = useState<InteractionMode>("idle");
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [dragCurrent, setDragCurrent] = useState<Point | null>(null);
  const [freehandPoints, setFreehandPoints] = useState<Point[]>([]);
  const [isFreehandDrawing, setIsFreehandDrawing] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState<Point[]>([]);
  const [isReplaying, setIsReplaying] = useState(false);
  const scenario = historyState.snapshots[historyState.cursor];
  const canUndo = historyState.cursor > 0;
  const canRedo = historyState.cursor < historyState.snapshots.length - 1;

  const paperPath = useMemo(
    () => polygonsToSvgPaths([rectToPolygon(0, 0, scenario.paper.width, scenario.paper.height)]),
    [scenario.paper.height, scenario.paper.width],
  );
  const resultPathCombined = useMemo(
    () => (result ? combinePolygonsToSvgPath(result.unfolded_result) : ""),
    [result],
  );
  const foldedPaths = useMemo(
    () => (result ? polygonsToSvgPaths(result.folded_silhouette) : []),
    [result],
  );
  const cutOverlayPaths = useMemo(
    () =>
      polygonsToSvgPaths(scenario.steps.flatMap((step) => (step.type === "cut" ? step.paths : []))),
    [scenario.steps],
  );
  const foldHistory = useMemo(
    () => scenario.steps.filter((step): step is FoldStep => step.type === "fold"),
    [scenario.steps],
  );
  const tt = (key: string, vars?: Record<string, string | number>): string => t(locale, key, vars);
  const modeInstructionKey = (() => {
    switch (mode) {
      case "pickFoldP1":
        return "app.instructionsPickFoldP1";
      case "pickFoldP2":
        return "app.instructionsPickFoldP2";
      case "drawRectCut":
        return "app.instructionsDrawRectCut";
      case "drawFreehandCut":
        return "app.instructionsDrawFreehandCut";
      case "drawPolygonCut":
        return "app.instructionsDrawPolygonCut";
      default:
        return "app.instructionsIdle";
    }
  })();
  const dragRect = useMemo(() => {
    if (!dragStart || !dragCurrent) {
      return null;
    }
    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const w = Math.abs(dragCurrent.x - dragStart.x);
    const h = Math.abs(dragCurrent.y - dragStart.y);
    return { x, y, w, h };
  }, [dragCurrent, dragStart]);

  async function handleReplay(): Promise<void> {
    setIsReplaying(true);
    setError("");
    try {
      const next = await replayScenario(scenario);
      setResult(next);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : tt("error.unknownReplay"));
    } finally {
      setIsReplaying(false);
    }
  }

  useEffect(() => {
    void handleReplay();
  }, [scenario]);

  function handleAddFold(): void {
    pushScenario(appendFoldStep(scenario, DEMO_FOLD));
  }

  function handleAddFoldFromForm(): void {
    if (foldForm.p1x === foldForm.p2x && foldForm.p1y === foldForm.p2y) {
      setError(tt("error.foldLineIdentical"));
      return;
    }
    setError("");
    pushScenario(
      appendFoldStep(scenario, {
        type: "fold",
        line: {
          p1: { x: foldForm.p1x, y: foldForm.p1y },
          p2: { x: foldForm.p2x, y: foldForm.p2y },
        },
        side: foldForm.side,
        kind: foldForm.kind,
      }),
    );
  }

  function handleAddCut(): void {
    pushScenario(appendCutStep(scenario, DEMO_CUT));
  }

  function handleAddRectCutFromForm(): void {
    if (rectCutForm.w <= 0 || rectCutForm.h <= 0) {
      setError(tt("error.cutRectPositive"));
      return;
    }
    setError("");
    pushScenario(
      appendCutStep(scenario, {
        type: "cut",
        paths: [rectToPolygon(rectCutForm.x, rectCutForm.y, rectCutForm.w, rectCutForm.h)],
      }),
    );
  }

  function handleAddCircleCutFromForm(): void {
    if (circleCutForm.r <= 0) {
      setError(tt("error.cutCircleRadiusPositive"));
      return;
    }
    if (circleCutForm.segments < 3) {
      setError(tt("error.cutCircleSegments"));
      return;
    }
    setError("");
    pushScenario(
      appendCutStep(scenario, {
        type: "cut",
        paths: [
          circleToPolygon(
            circleCutForm.cx,
            circleCutForm.cy,
            circleCutForm.r,
            circleCutForm.segments,
          ),
        ],
      }),
    );
  }

  function beginPickFoldP1(): void {
    setMode("pickFoldP1");
    setError("");
  }

  function beginDrawRectCutOnCanvas(): void {
    setMode("drawRectCut");
    setDragStart(null);
    setDragCurrent(null);
    setError("");
  }

  function beginDrawFreehandCutOnCanvas(): void {
    setMode("drawFreehandCut");
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setError("");
  }

  function beginDrawPolygonCutOnCanvas(): void {
    setMode("drawPolygonCut");
    setPolygonPoints([]);
    setError("");
  }

  function clearFreehandPath(): void {
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setError("");
  }

  function commitFreehandCut(): void {
    if (freehandPoints.length < 3) {
      setError(tt("error.freehandNeed3"));
      return;
    }
    try {
      const polygon = freehandToPolygon(freehandPoints, 2);
      pushScenario(
        appendCutStep(scenario, {
          type: "cut",
          paths: [polygon],
        }),
      );
      setMode("idle");
      setFreehandPoints([]);
      setIsFreehandDrawing(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : tt("error.freehandInvalid"));
    }
  }

  function clearPolygonPath(): void {
    setPolygonPoints([]);
    setError("");
  }

  function commitPolygonCut(): void {
    if (polygonPoints.length < 3) {
      setError(tt("error.polygonNeed3"));
      return;
    }
    try {
      const polygon = ensureSimpleClosedPolygon({ vertices: polygonPoints });
      pushScenario(
        appendCutStep(scenario, {
          type: "cut",
          paths: [polygon],
        }),
      );
      setMode("idle");
      setPolygonPoints([]);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : tt("error.polygonInvalid"));
    }
  }

  function pushScenario(next: Scenario): void {
    setHistoryState((prev) => {
      const snapshots = prev.snapshots.slice(0, prev.cursor + 1);
      snapshots.push(next);
      return {
        snapshots,
        cursor: snapshots.length - 1,
      };
    });
  }

  function handleUndo(): void {
    setHistoryState((prev) => ({
      ...prev,
      cursor: prev.cursor - 1,
    }));
    setResult(null);
    setError("");
  }

  function handleRedo(): void {
    setHistoryState((prev) => ({
      ...prev,
      cursor: prev.cursor + 1,
    }));
    setResult(null);
    setError("");
  }

  function handleRemoveStep(index: number): void {
    setError("");
    pushScenario(removeStep(scenario, index));
  }

  function getCanvasPoint(event: MouseEvent<SVGSVGElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = rect.width || 1;
    const height = rect.height || 1;
    const relX = (event.clientX - rect.left) / width;
    const relY = (event.clientY - rect.top) / height;
    const clampedX = Math.min(1, Math.max(0, relX));
    const clampedY = Math.min(1, Math.max(0, relY));
    return {
      x: Math.round(clampedX * scenario.paper.width),
      y: Math.round(clampedY * scenario.paper.height),
    };
  }

  function handleCanvasClick(event: MouseEvent<SVGSVGElement>): void {
    const point = getCanvasPoint(event);
    if (mode === "drawPolygonCut") {
      setPolygonPoints((prev) => [...prev, point]);
      return;
    }
    if (mode === "pickFoldP1") {
      setFoldForm((prev) => ({ ...prev, p1x: point.x, p1y: point.y }));
      setMode("pickFoldP2");
      return;
    }
    if (mode === "pickFoldP2") {
      setFoldForm((prev) => ({ ...prev, p2x: point.x, p2y: point.y }));
      if (foldForm.p1x === point.x && foldForm.p1y === point.y) {
        setError(tt("error.foldLineIdentical"));
        setMode("idle");
        return;
      }
      setError("");
      pushScenario(
        appendFoldStep(scenario, {
          type: "fold",
          line: {
            p1: { x: foldForm.p1x, y: foldForm.p1y },
            p2: { x: point.x, y: point.y },
          },
          side: foldForm.side,
          kind: foldForm.kind,
        }),
      );
      setMode("idle");
    }
  }

  function handleCanvasMouseDown(event: MouseEvent<SVGSVGElement>): void {
    if (mode === "drawRectCut") {
      const point = getCanvasPoint(event);
      setDragStart(point);
      setDragCurrent(point);
      return;
    }
    if (mode !== "drawFreehandCut") {
      return;
    }
    const point = getCanvasPoint(event);
    setIsFreehandDrawing(true);
    setFreehandPoints([point]);
  }

  function handleCanvasMouseMove(event: MouseEvent<SVGSVGElement>): void {
    if (mode === "drawRectCut") {
      if (!dragStart) {
        return;
      }
      setDragCurrent(getCanvasPoint(event));
      return;
    }
    if (mode !== "drawFreehandCut" || !isFreehandDrawing) {
      return;
    }
    const point = getCanvasPoint(event);
    setFreehandPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.x === point.x && last.y === point.y) {
        return prev;
      }
      return [...prev, point];
    });
  }

  function handleCanvasMouseUp(event: MouseEvent<SVGSVGElement>): void {
    if (mode === "drawRectCut") {
      if (!dragStart) {
        return;
      }
      const end = getCanvasPoint(event);
      const x = Math.min(dragStart.x, end.x);
      const y = Math.min(dragStart.y, end.y);
      const w = Math.abs(end.x - dragStart.x);
      const h = Math.abs(end.y - dragStart.y);
      setDragStart(null);
      setDragCurrent(null);

      if (w === 0 || h === 0) {
        setError(tt("error.dragRectNonZero"));
        return;
      }

      setRectCutForm({ x, y, w, h });
      setError("");
      pushScenario(
        appendCutStep(scenario, {
          type: "cut",
          paths: [rectToPolygon(x, y, w, h)],
        }),
      );
      setMode("idle");
      return;
    }
    if (mode !== "drawFreehandCut" || !isFreehandDrawing) {
      return;
    }
    const end = getCanvasPoint(event);
    setFreehandPoints((prev) => [...prev, end]);
    setIsFreehandDrawing(false);
  }

  function handleReset(): void {
    setHistoryState({
      snapshots: [createEmptyScenario(300, 300)],
      cursor: 0,
    });
    setResult(null);
    setError("");
    setMode("idle");
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setPolygonPoints([]);
  }

  function handleSetPaperSize(): void {
    if (paperForm.width <= 0 || paperForm.height <= 0) {
      setError(tt("error.paperPositive"));
      return;
    }
    setHistoryState({
      snapshots: [createEmptyScenario(paperForm.width, paperForm.height)],
      cursor: 0,
    });
    setResult(null);
    setError("");
    setMode("idle");
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setPolygonPoints([]);
  }

  function handleExportScenario(): void {
    const json = scenarioToJson(scenario);
    downloadTextFile("papercut-scenario.json", "application/json", json);
  }

  function handleExportSvg(): void {
    const svg = unfoldedPolygonsToSvg(
      result!.unfolded_result,
      scenario.paper.width,
      scenario.paper.height,
    );
    downloadTextFile("papercut-unfolded.svg", "image/svg+xml", svg);
  }

  return (
    <main className="layout">
      <section className="controls">
        <h1>{tt("app.title")}</h1>
        <p>{tt("app.currentSteps", { count: scenario.steps.length })}</p>
        <p>
          {tt("app.mode", {
            mode: tt(`mode.${mode}`),
          })}
          {isReplaying ? tt("app.replayingSuffix") : ""}
        </p>
        <p>{tt(modeInstructionKey)}</p>
        <h3>{tt("app.quickActions")}</h3>
        <div className="buttons">
          <button onClick={beginPickFoldP1}>{tt("button.quickFold")}</button>
          <button onClick={beginDrawRectCutOnCanvas}>{tt("button.quickRectCut")}</button>
          <button onClick={handleUndo} disabled={!canUndo}>
            {tt("button.undo")}
          </button>
          <button onClick={handleRedo} disabled={!canRedo}>
            {tt("button.redo")}
          </button>
          <button onClick={handleReset}>{tt("button.reset")}</button>
          <button onClick={handleExportScenario}>{tt("button.exportScenarioJson")}</button>
          <button onClick={handleExportSvg} disabled={!result}>
            {tt("button.exportUnfoldedSvg")}
          </button>
        </div>
        <details>
          <summary>{tt("app.advanced")}</summary>
          <div className="buttons">
            <button onClick={handleAddFold}>{tt("button.addDemoFold")}</button>
            <button onClick={handleAddCut}>{tt("button.addDemoCut")}</button>
            <button onClick={handleAddFoldFromForm}>{tt("button.addFoldFromInputs")}</button>
            <button onClick={handleAddRectCutFromForm}>{tt("button.addRectCutFromInputs")}</button>
            <button onClick={handleAddCircleCutFromForm}>
              {tt("button.addCircleCutFromInputs")}
            </button>
            <button onClick={beginPickFoldP1}>{tt("button.pickFoldPointsOnCanvas")}</button>
            <button onClick={beginDrawRectCutOnCanvas}>{tt("button.drawRectCutOnCanvas")}</button>
            <button onClick={beginDrawFreehandCutOnCanvas}>
              {tt("button.drawFreehandCutOnCanvas")}
            </button>
            <button onClick={commitFreehandCut}>{tt("button.commitFreehandCut")}</button>
            <button onClick={clearFreehandPath}>{tt("button.clearFreehandPath")}</button>
            <button onClick={beginDrawPolygonCutOnCanvas}>
              {tt("button.drawPolygonCutOnCanvas")}
            </button>
            <button onClick={commitPolygonCut}>{tt("button.commitPolygonCut")}</button>
            <button onClick={clearPolygonPath}>{tt("button.clearPolygonPath")}</button>
            <button onClick={handleReplay}>{tt("button.replay")}</button>
          </div>
        </details>
        <div className="inputs">
          <label>
            {tt("app.locale")}
            <select
              value={locale}
              onChange={(event) => setLocale(event.target.value as Locale)}
              data-testid="locale-select"
            >
              <option value="en">English</option>
              <option value="zh-TW">繁體中文</option>
            </select>
          </label>
          <label>
            {tt("label.paperWidth")}
            <input
              type="number"
              value={paperForm.width}
              onChange={(event) =>
                setPaperForm((prev) => ({ ...prev, width: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.paperHeight")}
            <input
              type="number"
              value={paperForm.height}
              onChange={(event) =>
                setPaperForm((prev) => ({ ...prev, height: Number(event.target.value) }))
              }
            />
          </label>
          <button onClick={handleSetPaperSize}>{tt("button.setPaperSize")}</button>
          <label>
            {tt("label.foldP1X")}
            <input
              type="number"
              value={foldForm.p1x}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, p1x: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.foldP1Y")}
            <input
              type="number"
              value={foldForm.p1y}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, p1y: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.foldP2X")}
            <input
              type="number"
              value={foldForm.p2x}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, p2x: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.foldP2Y")}
            <input
              type="number"
              value={foldForm.p2y}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, p2y: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.foldSide")}
            <select
              value={foldForm.side}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, side: event.target.value as FoldSide }))
              }
            >
              <option value="positive">{tt("option.positive")}</option>
              <option value="negative">{tt("option.negative")}</option>
            </select>
          </label>
          <label>
            {tt("label.foldKind")}
            <select
              value={foldForm.kind}
              onChange={(event) =>
                setFoldForm((prev) => ({ ...prev, kind: event.target.value as FoldKind }))
              }
            >
              <option value="valley">{tt("option.valley")}</option>
              <option value="mountain">{tt("option.mountain")}</option>
            </select>
          </label>
          <label>
            {tt("label.cutX")}
            <input
              type="number"
              value={rectCutForm.x}
              onChange={(event) =>
                setRectCutForm((prev) => ({ ...prev, x: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.cutY")}
            <input
              type="number"
              value={rectCutForm.y}
              onChange={(event) =>
                setRectCutForm((prev) => ({ ...prev, y: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.cutW")}
            <input
              type="number"
              value={rectCutForm.w}
              onChange={(event) =>
                setRectCutForm((prev) => ({ ...prev, w: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.cutH")}
            <input
              type="number"
              value={rectCutForm.h}
              onChange={(event) =>
                setRectCutForm((prev) => ({ ...prev, h: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.circleCx")}
            <input
              type="number"
              value={circleCutForm.cx}
              onChange={(event) =>
                setCircleCutForm((prev) => ({ ...prev, cx: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.circleCy")}
            <input
              type="number"
              value={circleCutForm.cy}
              onChange={(event) =>
                setCircleCutForm((prev) => ({ ...prev, cy: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.circleR")}
            <input
              type="number"
              value={circleCutForm.r}
              onChange={(event) =>
                setCircleCutForm((prev) => ({ ...prev, r: Number(event.target.value) }))
              }
            />
          </label>
          <label>
            {tt("label.circleSegments")}
            <input
              type="number"
              value={circleCutForm.segments}
              onChange={(event) =>
                setCircleCutForm((prev) => ({ ...prev, segments: Number(event.target.value) }))
              }
            />
          </label>
        </div>
        <ol className="stepList">
          {scenario.steps.map((step, index) => (
            <li key={`step-${index}-${step.type}`}>
              <span>{step.type}</span>
              <button onClick={() => handleRemoveStep(index)}>{`Remove Step ${index}`}</button>
            </li>
          ))}
        </ol>
        {error ? <p className="error">{error}</p> : null}
      </section>

      <section className="canvasWrap">
        <h2>{tt("app.foldWorkspace")}</h2>
        <svg
          viewBox={`0 0 ${scenario.paper.width} ${scenario.paper.height}`}
          className="canvas"
          data-testid="canvas-svg"
          onClick={handleCanvasClick}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
        >
          {paperPath.map((d) => (
            <path key={`paper-${d}`} d={d} className="paper" />
          ))}
          {foldHistory.map((fold, index) => (
            <line
              key={`fold-history-${index}`}
              className="foldHistory"
              x1={fold.line.p1.x}
              y1={fold.line.p1.y}
              x2={fold.line.p2.x}
              y2={fold.line.p2.y}
            />
          ))}
          {cutOverlayPaths.map((d) => (
            <path key={`cut-overlay-${d}`} d={d} className="cutOverlay" />
          ))}
          <line
            className="foldGuide"
            x1={foldForm.p1x}
            y1={foldForm.p1y}
            x2={foldForm.p2x}
            y2={foldForm.p2y}
          />
          {dragRect ? (
            <rect
              className="cutGuide"
              x={dragRect.x}
              y={dragRect.y}
              width={dragRect.w}
              height={dragRect.h}
            />
          ) : null}
          {freehandPoints.length > 0 ? (
            <polyline
              className="freehandGuide"
              points={freehandPoints.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
            />
          ) : null}
          {polygonPoints.length > 0 ? (
            <polyline
              className="polygonGuide"
              points={polygonPoints.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
            />
          ) : null}
          {foldedPaths.map((d) => (
            <path key={`folded-live-${d}`} d={d} className="foldedResult" />
          ))}
        </svg>
        <h2>{tt("app.finalResult")}</h2>
        <svg viewBox={`0 0 ${scenario.paper.width} ${scenario.paper.height}`} className="canvas">
          {paperPath.map((d) => (
            <path key={`unfolded-paper-${d}`} d={d} className="paper" />
          ))}
          {resultPathCombined.length > 0 ? (
            <path d={resultPathCombined} className="result" fillRule="evenodd" />
          ) : null}
        </svg>
      </section>
    </main>
  );
}
