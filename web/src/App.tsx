import { type MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { appendCutStep, appendFoldStep, createEmptyScenario, removeStep } from "./domain/commands";
import type { FoldKind, FoldSide, FoldStep, Point, ReplayResult, Scenario } from "./domain/types";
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
import StatusBar from "./components/StatusBar";
import StepsPanel from "./components/StepsPanel";
import ToolBar from "./components/ToolBar";
import ToolOptionsPanel from "./components/ToolOptionsPanel";
import TopBar from "./components/TopBar";

export type ActiveTool = "fold" | "rectCut" | "circleCut" | "freehand" | "polygon";

export default function App(): JSX.Element {
  const [locale, setLocale] = useState<Locale>(() => detectLocale());
  const [historyState, setHistoryState] = useState<{
    snapshots: Scenario[];
    cursor: number;
  }>(() => ({
    snapshots: [createEmptyScenario(300, 300)],
    cursor: 0,
  }));
  const [result, setResult] = useState<ReplayResult | null>(null);
  const [error, setError] = useState<string>("");
  const [activeTool, setActiveTool] = useState<ActiveTool>("fold");
  const [foldForm, setFoldForm] = useState<{ side: FoldSide; kind: FoldKind }>({
    side: "positive",
    kind: "valley",
  });
  const [foldP1, setFoldP1] = useState<Point | null>(null);
  const [dragStart, setDragStart] = useState<Point | null>(null);
  const [dragCurrent, setDragCurrent] = useState<Point | null>(null);
  const [freehandPoints, setFreehandPoints] = useState<Point[]>([]);
  const [isFreehandDrawing, setIsFreehandDrawing] = useState(false);
  const [polygonPoints, setPolygonPoints] = useState<Point[]>([]);
  const [isReplaying, setIsReplaying] = useState(false);

  const svgRef = useRef<SVGSVGElement>(null);
  // null = fit paper to canvas; set when user zooms/pans
  const [vb, setVb] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [panDrag, setPanDrag] = useState<{
    mx: number;
    my: number;
    origVb: { x: number; y: number; w: number; h: number };
  } | null>(null);

  const scenario = historyState.snapshots[historyState.cursor];
  const effectiveVb = vb ?? { x: 0, y: 0, w: scenario.paper.width, h: scenario.paper.height };
  const canUndo = historyState.cursor > 0;
  const canRedo = historyState.cursor < historyState.snapshots.length - 1;

  const paperPath = useMemo(
    () => polygonsToSvgPaths([rectToPolygon(0, 0, scenario.paper.width, scenario.paper.height)]),
    [scenario.paper.height, scenario.paper.width],
  );
  const hasFoldSteps = useMemo(
    () => scenario.steps.some((s) => s.type === "fold"),
    [scenario.steps],
  );
  const hasCutSteps = useMemo(() => scenario.steps.some((s) => s.type === "cut"), [scenario.steps]);
  const foldedPath = useMemo(
    () => (result && hasFoldSteps ? combinePolygonsToSvgPath(result.folded_silhouette) : ""),
    [result, hasFoldSteps],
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
    if (activeTool === "fold") {
      return foldP1 === null ? "app.instructionsPickFoldP1" : "app.instructionsPickFoldP2";
    }
    if (activeTool === "rectCut") return "app.instructionsDrawRectCut";
    if (activeTool === "circleCut") return "app.instructionsDrawCircleCut";
    if (activeTool === "freehand") return "app.instructionsDrawFreehandCut";
    /* c8 ignore next 2 */
    if (activeTool === "polygon") return "app.instructionsDrawPolygonCut";
    return "app.instructionsPickFoldP1";
  })();

  const dragRect = useMemo(() => {
    if (!dragStart || !dragCurrent) return null;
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

  // Passive:false wheel listener for zoom (React's onWheel is passive by default)
  useEffect(() => {
    const el = svgRef.current;
    /* c8 ignore next */
    if (!el) return;
    const onWheel = (e: WheelEvent): void => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      setVb((prev) => {
        const cur = prev ?? { x: 0, y: 0, w: scenario.paper.width, h: scenario.paper.height };
        const factor = e.deltaY < 0 ? 0.92 : 1 / 0.92;
        /* c8 ignore next 2 */
        const cx = cur.x + ((e.clientX - rect.left) / (rect.width || 1)) * cur.w;
        const cy = cur.y + ((e.clientY - rect.top) / (rect.height || 1)) * cur.h;
        return {
          x: cx - (cx - cur.x) * factor,
          y: cy - (cy - cur.y) * factor,
          w: cur.w * factor,
          h: cur.h * factor,
        };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [scenario.paper.width, scenario.paper.height]);

  function handleSelectTool(tool: ActiveTool): void {
    setActiveTool(tool);
    setFoldP1(null);
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setPolygonPoints([]);
    setError("");
  }

  function handleApplySymmetricFolds(n: number): void {
    const w = scenario.paper.width;
    const h = scenario.paper.height;
    // Alternating vertical/horizontal folds, halving each time.
    // Fold i (0-indexed): even = vertical at x = w/2^(i/2+1), odd = horizontal at y = h/2^((i+1)/2+1)
    // Side conventions: vertical folds fold right→left (side=negative), horizontal fold bottom→top (side=positive).
    let next = scenario;
    for (let i = 0; i < n; i++) {
      const isVertical = i % 2 === 0;
      const exp = Math.floor(i / 2) + 1;
      const foldStep = isVertical
        ? {
            type: "fold" as const,
            line: { p1: { x: w / 2 ** exp, y: 0 }, p2: { x: w / 2 ** exp, y: h } },
            side: "negative" as const,
            kind: "valley" as const,
          }
        : {
            type: "fold" as const,
            line: { p1: { x: 0, y: h / 2 ** exp }, p2: { x: w, y: h / 2 ** exp } },
            side: "positive" as const,
            kind: "valley" as const,
          };
      next = appendFoldStep(next, foldStep);
    }
    pushScenario(next);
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
      setFreehandPoints([]);
      setIsFreehandDrawing(false);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : tt("error.freehandInvalid"));
    }
  }

  function clearFreehandPath(): void {
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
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
      setPolygonPoints([]);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : tt("error.polygonInvalid"));
    }
  }

  function clearPolygonPath(): void {
    setPolygonPoints([]);
    setError("");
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
    const evb = effectiveVb;
    // Compute scale and offset for preserveAspectRatio="xMidYMid meet" letterboxing
    const canvasAspect = (rect.width || 1) / (rect.height || 1);
    const vbAspect = evb.w / evb.h;
    let scale: number, offsetX: number, offsetY: number;
    if (canvasAspect > vbAspect) {
      // Canvas wider: pillarbox (blank left/right)
      scale = rect.height / evb.h;
      offsetX = (rect.width - evb.w * scale) / 2;
      offsetY = 0;
    } else {
      // Canvas taller: letterbox (blank top/bottom)
      scale = rect.width / evb.w;
      offsetX = 0;
      offsetY = (rect.height - evb.h * scale) / 2;
    }
    return {
      x: Math.round(evb.x + (event.clientX - rect.left - offsetX) / scale),
      y: Math.round(evb.y + (event.clientY - rect.top - offsetY) / scale),
    };
  }

  function handleCanvasClick(event: MouseEvent<SVGSVGElement>): void {
    const point = getCanvasPoint(event);

    if (activeTool === "polygon") {
      setPolygonPoints((prev) => [...prev, point]);
      return;
    }

    if (activeTool === "fold") {
      if (foldP1 === null) {
        setFoldP1(point);
        return;
      }
      if (foldP1.x === point.x && foldP1.y === point.y) {
        setError(tt("error.foldLineIdentical"));
        setFoldP1(null);
        return;
      }
      setError("");
      pushScenario(
        appendFoldStep(scenario, {
          type: "fold",
          line: { p1: foldP1, p2: point },
          side: foldForm.side,
          kind: foldForm.kind,
        }),
      );
      setFoldP1(null);
    }
  }

  function handleCanvasMouseDown(event: MouseEvent<SVGSVGElement>): void {
    if (event.button === 1) {
      event.preventDefault();
      setPanDrag({ mx: event.clientX, my: event.clientY, origVb: effectiveVb });
      return;
    }
    if (activeTool === "rectCut" || activeTool === "circleCut") {
      const point = getCanvasPoint(event);
      setDragStart(point);
      setDragCurrent(point);
      return;
    }
    if (activeTool !== "freehand") return;
    const point = getCanvasPoint(event);
    setIsFreehandDrawing(true);
    setFreehandPoints([point]);
  }

  function handleCanvasMouseMove(event: MouseEvent<SVGSVGElement>): void {
    if (panDrag) {
      const rect = event.currentTarget.getBoundingClientRect();
      /* c8 ignore next 2 */
      const dx = ((event.clientX - panDrag.mx) / (rect.width || 1)) * panDrag.origVb.w;
      const dy = ((event.clientY - panDrag.my) / (rect.height || 1)) * panDrag.origVb.h;
      setVb({ ...panDrag.origVb, x: panDrag.origVb.x - dx, y: panDrag.origVb.y - dy });
      return;
    }
    if (activeTool === "rectCut" || activeTool === "circleCut") {
      if (!dragStart) return;
      setDragCurrent(getCanvasPoint(event));
      return;
    }
    if (activeTool !== "freehand" || !isFreehandDrawing) return;
    const point = getCanvasPoint(event);
    setFreehandPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.x === point.x && last.y === point.y) return prev;
      return [...prev, point];
    });
  }

  function handleCanvasMouseUp(event: MouseEvent<SVGSVGElement>): void {
    if (panDrag) {
      setPanDrag(null);
      return;
    }
    if (activeTool === "circleCut") {
      if (!dragStart) return;
      const end = getCanvasPoint(event);
      const r = Math.round(Math.sqrt((end.x - dragStart.x) ** 2 + (end.y - dragStart.y) ** 2));
      setDragStart(null);
      setDragCurrent(null);
      if (r === 0) {
        setError(tt("error.dragCircleNonZero"));
        return;
      }
      setError("");
      pushScenario(
        appendCutStep(scenario, {
          type: "cut",
          paths: [circleToPolygon(dragStart.x, dragStart.y, r, 24)],
        }),
      );
      return;
    }
    if (activeTool === "rectCut") {
      if (!dragStart) return;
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
      setError("");
      pushScenario(
        appendCutStep(scenario, {
          type: "cut",
          paths: [rectToPolygon(x, y, w, h)],
        }),
      );
      return;
    }
    if (activeTool !== "freehand" || !isFreehandDrawing) return;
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
    setFoldP1(null);
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setPolygonPoints([]);
    setVb(null);
  }

  function handleSetPaperSize(width: number, height: number): boolean {
    if (width <= 0 || height <= 0) {
      setError(tt("error.paperPositive"));
      return false;
    }
    setHistoryState({
      snapshots: [createEmptyScenario(width, height)],
      cursor: 0,
    });
    setResult(null);
    setError("");
    setFoldP1(null);
    setDragStart(null);
    setDragCurrent(null);
    setFreehandPoints([]);
    setIsFreehandDrawing(false);
    setPolygonPoints([]);
    setVb(null);
    return true;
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

  // Build fold guide line from foldP1 to current or same point
  const foldGuideP1 = foldP1 ?? { x: 0, y: 0 };
  const foldGuideP2 = foldP1 ?? { x: 0, y: 0 };

  return (
    <div className="layout">
      <TopBar
        scenario={scenario}
        canUndo={canUndo}
        canRedo={canRedo}
        result={result}
        locale={locale}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onReset={handleReset}
        onSetPaperSize={handleSetPaperSize}
        onExportJson={handleExportScenario}
        onExportSvg={handleExportSvg}
        onLocaleChange={setLocale}
      />
      <aside className="leftPanel">
        <ToolBar activeTool={activeTool} locale={locale} onSelectTool={handleSelectTool} />
        <ToolOptionsPanel
          activeTool={activeTool}
          foldForm={foldForm}
          freehandPointCount={freehandPoints.length}
          polygonPointCount={polygonPoints.length}
          locale={locale}
          onFoldFormChange={setFoldForm}
          onApplySymmetricFolds={handleApplySymmetricFolds}
          onCommitFreehand={commitFreehandCut}
          onClearFreehand={clearFreehandPath}
          onCommitPolygon={commitPolygonCut}
          onClearPolygon={clearPolygonPath}
        />
      </aside>
      <section className="centerCanvas">
        <svg
          ref={svgRef}
          viewBox={`${effectiveVb.x} ${effectiveVb.y} ${effectiveVb.w} ${effectiveVb.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="canvas"
          data-testid="canvas-svg"
          onClick={handleCanvasClick}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
        >
          <defs>
            <clipPath id="paper-clip">
              <rect x={0} y={0} width={scenario.paper.width} height={scenario.paper.height} />
            </clipPath>
          </defs>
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
          <g clipPath="url(#paper-clip)">
            {foldedPath ? (
              <path d={foldedPath} className="foldedResult" fillRule="nonzero" />
            ) : null}
            {cutOverlayPaths.map((d) => (
              <path key={`cut-overlay-${d}`} d={d} className="cutOverlay" />
            ))}
          </g>
          {foldP1 && (
            <line
              className="foldGuide"
              x1={foldGuideP1.x}
              y1={foldGuideP1.y}
              x2={foldGuideP2.x}
              y2={foldGuideP2.y}
            />
          )}
          {activeTool === "rectCut" && dragRect ? (
            <rect
              className="cutGuide"
              x={dragRect.x}
              y={dragRect.y}
              width={dragRect.w}
              height={dragRect.h}
            />
          ) : null}
          {activeTool === "circleCut" && dragStart && dragCurrent ? (
            <circle
              className="cutGuide"
              cx={dragStart.x}
              cy={dragStart.y}
              r={Math.round(
                Math.sqrt((dragCurrent.x - dragStart.x) ** 2 + (dragCurrent.y - dragStart.y) ** 2),
              )}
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
        </svg>
      </section>
      <aside className="rightPanel">
        <div className="resultLabel">{tt("app.finalResult")}</div>
        <div className="resultSvgWrap">
          <svg
            className="resultSvg"
            viewBox={`0 0 ${scenario.paper.width} ${scenario.paper.height}`}
            style={{ aspectRatio: `${scenario.paper.width} / ${scenario.paper.height}` }}
          >
            {result && hasCutSteps ? (
              <path
                d={combinePolygonsToSvgPath(result.unfolded_result)}
                className="unfoldedPiece"
                fillRule="evenodd"
              />
            ) : (
              paperPath.map((d) => (
                <path key={`unfolded-paper-${d}`} d={d} className="unfoldedPiece" />
              ))
            )}
          </svg>
        </div>
        <div className="stepsLabel">{tt("app.steps")}</div>
        <StepsPanel steps={scenario.steps} locale={locale} onRemove={handleRemoveStep} />
      </aside>
      <StatusBar
        instruction={tt(modeInstructionKey)}
        error={error}
        isReplaying={isReplaying}
        sponsorLabel={tt("app.sponsor")}
        sponsorUrl={tt("app.sponsorUrl")}
      />
    </div>
  );
}
