import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import * as normalize from "./geometry/normalize";

const replayScenarioMock = vi.hoisted(() => vi.fn());
const scenarioToJsonMock = vi.hoisted(() => vi.fn());
const unfoldedPolygonsToSvgMock = vi.hoisted(() => vi.fn());
const downloadTextFileMock = vi.hoisted(() => vi.fn());

vi.mock("./geometry/facade", () => ({
  replayScenario: replayScenarioMock,
}));

vi.mock("./export/files", () => ({
  scenarioToJson: scenarioToJsonMock,
  unfoldedPolygonsToSvg: unfoldedPolygonsToSvgMock,
  downloadTextFile: downloadTextFileMock,
}));

describe("App", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders layout zones and initial state", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [
        {
          vertices: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 1, y: 1 },
          ],
        },
      ],
      piece_count: 1,
    });
    render(<App />);

    // TopBar renders
    expect(screen.getByText("PaperCut")).toBeInTheDocument();
    expect(screen.getByTestId("paper-size-pill")).toBeInTheDocument();

    // ToolBar renders all 5 tools
    expect(screen.getByText("Fold")).toBeInTheDocument();
    expect(screen.getByText("Rect Cut")).toBeInTheDocument();
    expect(screen.getByText("Circle Cut")).toBeInTheDocument();
    expect(screen.getByText("Freehand")).toBeInTheDocument();
    expect(screen.getByText("Polygon")).toBeInTheDocument();

    // StepsPanel empty state
    expect(screen.getByText("No steps yet. Pick a tool to start.")).toBeInTheDocument();

    // StatusBar instruction
    expect(screen.getByText("Click the first point of the fold line.")).toBeInTheDocument();

    await waitFor(() => {
      expect(replayScenarioMock).toHaveBeenCalled();
    });
  });

  it("shows replay error", async () => {
    replayScenarioMock.mockRejectedValueOnce(new Error("boom"));
    render(<App />);
    fireEvent.click(screen.getByText("Undo"));
    await waitFor(() => {
      expect(screen.getByText("boom")).toBeInTheDocument();
    });
  });

  it("falls back to unknown error message for non-error throws", async () => {
    replayScenarioMock.mockRejectedValueOnce("bad");
    render(<App />);
    // trigger a scenario change to trigger replay
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });
    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 200, clientY: 200 });
    await waitFor(() => {
      expect(screen.getByText("Unknown replay error")).toBeInTheDocument();
    });
  });

  it("reset clears state", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [],
      piece_count: 0,
    });
    render(<App />);

    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });
    // add a fold step
    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 200, clientY: 200 });

    await waitFor(() => {
      expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Reset"));
    expect(screen.getByText("No steps yet. Pick a tool to start.")).toBeInTheDocument();
  });

  it("export json and svg from TopBar export dropdown", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [
        {
          vertices: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 1, y: 1 },
          ],
        },
      ],
      piece_count: 1,
    });
    scenarioToJsonMock.mockReturnValueOnce('{"version":1}');
    unfoldedPolygonsToSvgMock.mockReturnValueOnce("<svg></svg>");
    render(<App />);

    await waitFor(() => expect(replayScenarioMock).toHaveBeenCalled());

    // open export dropdown
    fireEvent.click(screen.getByText(/Export ▾/));
    fireEvent.click(screen.getByText("Export Scenario JSON"));
    expect(scenarioToJsonMock).toHaveBeenCalledTimes(1);
    expect(downloadTextFileMock).toHaveBeenCalledWith(
      "papercut-scenario.json",
      "application/json",
      '{"version":1}',
    );

    fireEvent.click(screen.getByText(/Export ▾/));
    fireEvent.click(screen.getByText("Export Unfolded SVG"));
    expect(unfoldedPolygonsToSvgMock).toHaveBeenCalledTimes(1);
    expect(downloadTextFileMock).toHaveBeenCalledWith(
      "papercut-unfolded.svg",
      "image/svg+xml",
      "<svg></svg>",
    );
  });

  it("disables svg export before replay result exists", () => {
    render(<App />);
    fireEvent.click(screen.getByText(/Export ▾/));
    const svgButton = screen.getByText("Export Unfolded SVG");
    expect(svgButton).toBeDisabled();
    fireEvent.click(svgButton);
    expect(unfoldedPolygonsToSvgMock).not.toHaveBeenCalled();
  });

  it("picks fold points on canvas via click", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // fold tool is default; click p1
    fireEvent.click(canvas, { clientX: 30, clientY: 40 });
    expect(screen.getByText("Click the second point to apply the fold.")).toBeInTheDocument();

    // click p2 to commit fold
    fireEvent.click(canvas, { clientX: 270, clientY: 260 });
    // step added, steps panel no longer empty
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("shows error when fold p1 === p2", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(canvas, { clientX: 30, clientY: 40 });
    fireEvent.click(canvas, { clientX: 30, clientY: 40 });
    expect(screen.getByText("Fold line points must not be identical")).toBeInTheDocument();
  });

  it("getCanvasPoint handles wider-than-paper canvas (pillarbox)", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    // canvas 600 wide × 300 tall, paper 300×300 → pillarbox (150px each side)
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 600,
      bottom: 300,
      width: 600,
      height: 300,
      toJSON: () => ({}),
    });
    // click at x=150 (left edge of paper) y=0 → paper coord (0,0)
    fireEvent.click(canvas, { clientX: 150, clientY: 0 });
    expect(screen.getByText("Click the second point to apply the fold.")).toBeInTheDocument();
  });

  it("handles zero-size canvas bounding box fallback", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 10,
      y: 20,
      left: 10,
      top: 20,
      right: 10,
      bottom: 20,
      width: 0,
      height: 0,
      toJSON: () => ({}),
    });

    fireEvent.click(canvas, { clientX: 12, clientY: 21 });
    // p1 was set (instruction changes to p2 message)
    expect(screen.getByText("Click the second point to apply the fold.")).toBeInTheDocument();
  });

  it("draws rectangle cut on canvas and validates zero-size drag", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // switch to rectCut tool
    fireEvent.click(screen.getByText("Rect Cut"));

    // drag without pressing mousedown first — mouseUp without dragStart is a no-op
    fireEvent.mouseMove(canvas, { clientX: 30, clientY: 30 });
    fireEvent.mouseUp(canvas, { clientX: 30, clientY: 30 });
    expect(
      screen.queryByText("Drag rectangle needs non-zero width and height"),
    ).not.toBeInTheDocument();

    // zero-size drag
    fireEvent.mouseDown(canvas, { clientX: 50, clientY: 60 });
    fireEvent.mouseMove(canvas, { clientX: 100, clientY: 120 });
    fireEvent.mouseUp(canvas, { clientX: 50, clientY: 60 });
    expect(screen.getByText("Drag rectangle needs non-zero width and height")).toBeInTheDocument();

    // valid drag
    fireEvent.mouseDown(canvas, { clientX: 60, clientY: 70 });
    fireEvent.mouseMove(canvas, { clientX: 110, clientY: 130 });
    fireEvent.mouseUp(canvas, { clientX: 110, clientY: 130 });
    expect(
      screen.queryByText("Drag rectangle needs non-zero width and height"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("draws circle cut on canvas by dragging", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Circle Cut"));

    // mouseup without mousedown is a no-op
    fireEvent.mouseUp(canvas, { clientX: 180, clientY: 150 });

    // zero-radius drag (same point) shows error
    fireEvent.mouseDown(canvas, { clientX: 150, clientY: 150 });
    fireEvent.mouseUp(canvas, { clientX: 150, clientY: 150 });
    expect(screen.getByText("Circle drag radius must be non-zero")).toBeInTheDocument();

    // valid drag commits a circle cut step
    fireEvent.mouseDown(canvas, { clientX: 150, clientY: 150 });
    fireEvent.mouseMove(canvas, { clientX: 180, clientY: 150 });
    fireEvent.mouseUp(canvas, { clientX: 180, clientY: 150 });
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("validates and commits freehand cut from canvas path", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Freehand"));

    // commit with no points
    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(screen.getByText("Freehand cut requires at least 3 points")).toBeInTheDocument();

    // draw collinear points — freehandToPolygon will error
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 40, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 80, clientY: 20 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(screen.getByText("Polygon requires at least 3 vertices")).toBeInTheDocument();

    // clear and draw good path
    fireEvent.click(screen.getByText("Clear Freehand Path"));
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 40, clientY: 40 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));

    expect(screen.queryByText("Polygon requires at least 3 vertices")).not.toBeInTheDocument();
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("handles non-error freehand conversion failure", () => {
    vi.spyOn(normalize, "freehandToPolygon").mockImplementationOnce(() => {
      throw "bad";
    });

    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Freehand"));
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 40, clientY: 40 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));

    expect(screen.getByText("Invalid freehand path")).toBeInTheDocument();
  });

  it("supports polygon cut preview, clear, validation and commit", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Polygon"));

    // commit with no points
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Polygon cut requires at least 3 points")).toBeInTheDocument();

    // add 3 identical points — ensureSimpleClosedPolygon will error
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    expect(document.querySelector(".polygonGuide")).toBeTruthy();
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Polygon degenerates after deduplication")).toBeInTheDocument();

    // clear and draw valid polygon
    fireEvent.click(screen.getByText("Clear Polygon Path"));
    expect(document.querySelector(".polygonGuide")).toBeNull();

    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(canvas, { clientX: 40, clientY: 90 });
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.queryByText("Polygon degenerates after deduplication")).not.toBeInTheDocument();
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("handles non-error polygon conversion failure", () => {
    vi.spyOn(normalize, "ensureSimpleClosedPolygon").mockImplementationOnce(() => {
      throw "bad";
    });

    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Polygon"));
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(canvas, { clientX: 40, clientY: 90 });
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Invalid polygon path")).toBeInTheDocument();
  });

  it("undo and redo flow", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [],
      piece_count: 0,
    });
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // add a fold step and a circle cut step
    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 200, clientY: 200 });

    await waitFor(() =>
      expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByText("Undo"));
    expect(screen.getByText("No steps yet. Pick a tool to start.")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Redo"));
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("remove step from StepsPanel", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [],
      unfolded_result: [],
      piece_count: 0,
    });
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 200, clientY: 200 });

    await waitFor(() =>
      expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument(),
    );

    fireEvent.click(screen.getByRole("button", { name: "Remove step 0" }));
    expect(screen.getByText("No steps yet. Pick a tool to start.")).toBeInTheDocument();
  });

  it("validates and applies paper size changes from TopBar", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");

    // Open paper size pill
    fireEvent.click(screen.getByTestId("paper-size-pill"));

    // Try invalid size
    fireEvent.change(screen.getByLabelText("Paper Width"), { target: { value: "0" } });
    fireEvent.click(screen.getByText("Set Paper Size"));
    expect(screen.getByText("Paper width and height must be positive")).toBeInTheDocument();

    // Valid size
    fireEvent.change(screen.getByLabelText("Paper Width"), { target: { value: "400" } });
    fireEvent.change(screen.getByLabelText("Paper Height"), { target: { value: "500" } });
    fireEvent.click(screen.getByText("Set Paper Size"));
    expect(screen.queryByText("Paper width and height must be positive")).not.toBeInTheDocument();
    expect(canvas.getAttribute("viewBox")).toBe("0 0 400 500");
  });

  it("cancel paper size edit returns to pill", () => {
    render(<App />);
    fireEvent.click(screen.getByTestId("paper-size-pill"));
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByTestId("paper-size-pill")).toBeInTheDocument();
  });

  it("switching tools resets draw state and clears error", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // click p1 for fold
    fireEvent.click(canvas, { clientX: 30, clientY: 40 });
    expect(screen.getByText("Click the second point to apply the fold.")).toBeInTheDocument();

    // switch tool — resets foldP1
    fireEvent.click(screen.getByText("Rect Cut"));
    expect(screen.getByText("Drag on canvas to apply a rectangle cut.")).toBeInTheDocument();
  });

  it("freehand mousemove is ignored before mousedown", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    fireEvent.click(screen.getByText("Freehand"));
    fireEvent.mouseMove(canvas, { clientX: 10, clientY: 10 });
    fireEvent.mouseUp(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(screen.getByText("Freehand cut requires at least 3 points")).toBeInTheDocument();
  });

  it("renders folded silhouette paths when replay returns non-empty folded_silhouette", async () => {
    replayScenarioMock.mockResolvedValue({
      folded_silhouette: [
        {
          vertices: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
            { x: 0, y: 1 },
          ],
        },
      ],
      unfolded_result: [],
      piece_count: 1,
    });
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });
    // add a fold step so hasFoldSteps=true and foldedPaths are rendered
    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 200, clientY: 200 });
    await waitFor(() => {
      expect(document.querySelectorAll("path.foldedResult").length).toBeGreaterThanOrEqual(1);
    });
  });

  it("locale change switches language", () => {
    render(<App />);
    fireEvent.change(screen.getByTestId("locale-select"), { target: { value: "zh-TW" } });
    expect(screen.getByText("折疊")).toBeInTheDocument();
  });

  it("mousedown on canvas is ignored when activeTool is not rectCut or freehand", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });
    // polygon tool: mousedown on canvas should be a no-op (line 305)
    fireEvent.click(screen.getByText("Polygon"));
    fireEvent.mouseDown(canvas, { clientX: 10, clientY: 10 });
    // no crash, no state change; commit button still shows 0 vertices
    expect(screen.getByText("0 vertices")).toBeInTheDocument();
  });

  it("wheel event zooms the canvas viewBox", async () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // Zoom in (deltaY < 0)
    canvas.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -100, clientX: 150, clientY: 150, bubbles: true }),
    );
    await waitFor(() => {
      const vb = canvas.getAttribute("viewBox")!.split(" ").map(Number);
      expect(vb[2]).toBeLessThan(300); // width shrank = zoomed in
    });

    // Zoom out (deltaY > 0)
    canvas.dispatchEvent(
      new WheelEvent("wheel", { deltaY: 100, clientX: 150, clientY: 150, bubbles: true }),
    );
    await waitFor(() => {
      // viewBox should change again
      const vb = canvas.getAttribute("viewBox")!.split(" ").map(Number);
      expect(vb[2]).toBeGreaterThan(0); // still a valid viewBox
    });
  });

  it("middle mouse drag pans the canvas", async () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // First zoom in so vb is set
    canvas.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -100, clientX: 150, clientY: 150, bubbles: true }),
    );
    await waitFor(() => {
      expect(canvas.getAttribute("viewBox")).not.toBe("0 0 300 300");
    });

    const vbBefore = canvas.getAttribute("viewBox")!;

    // Middle mouse down, move, up → pan
    fireEvent.mouseDown(canvas, { button: 1, clientX: 150, clientY: 150 });
    fireEvent.mouseMove(canvas, { clientX: 200, clientY: 150 });
    fireEvent.mouseUp(canvas, { button: 1, clientX: 200, clientY: 150 });

    // viewBox x should have shifted
    await waitFor(() => {
      expect(canvas.getAttribute("viewBox")).not.toBe(vbBefore);
    });
  });

  it("getCanvasPoint uses vb when zoomed", async () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 300,
      bottom: 300,
      width: 300,
      height: 300,
      toJSON: () => ({}),
    });

    // Zoom in to set vb
    canvas.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -100, clientX: 0, clientY: 0, bubbles: true }),
    );
    await waitFor(() => {
      expect(canvas.getAttribute("viewBox")).not.toBe("0 0 300 300");
    });

    // click p1 then p2 — fold step added, confirming getCanvasPoint with vb works
    fireEvent.click(canvas, { clientX: 10, clientY: 10 });
    fireEvent.click(canvas, { clientX: 100, clientY: 100 });
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("applies symmetric folds via ToolOptionsPanel button", () => {
    render(<App />);
    // fold tool is default; "Apply Symmetric Folds" button is visible
    fireEvent.click(screen.getByText("Apply Symmetric Folds"));
    // 2 fold steps added (default N=2), steps panel no longer empty
    expect(screen.queryByText("No steps yet. Pick a tool to start.")).not.toBeInTheDocument();
  });

  it("fold tool options: side and kind selectors", () => {
    render(<App />);
    // fold is default tool, options panel shows side/kind
    fireEvent.change(screen.getByLabelText("Fold Side"), { target: { value: "negative" } });
    fireEvent.change(screen.getByLabelText("Fold Kind"), { target: { value: "mountain" } });
    expect((screen.getByLabelText("Fold Side") as HTMLSelectElement).value).toBe("negative");
    expect((screen.getByLabelText("Fold Kind") as HTMLSelectElement).value).toBe("mountain");
  });
});
