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

  it("renders and mutates scenario steps", async () => {
    replayScenarioMock.mockResolvedValueOnce({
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

    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Add Demo Fold"));
    fireEvent.click(screen.getByText("Add Demo Cut"));
    expect(screen.getByText("Current steps: 2")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Replay"));
    await waitFor(() => {
      expect(replayScenarioMock).toHaveBeenCalledTimes(1);
    });
    expect(document.querySelectorAll("path.result").length).toBe(1);

    fireEvent.click(screen.getByText("Export Scenario JSON"));
    expect(scenarioToJsonMock).toHaveBeenCalledTimes(1);
    expect(downloadTextFileMock).toHaveBeenCalledWith(
      "papercut-scenario.json",
      "application/json",
      '{"version":1}',
    );

    fireEvent.click(screen.getByText("Export Unfolded SVG"));
    expect(unfoldedPolygonsToSvgMock).toHaveBeenCalledTimes(1);
    expect(downloadTextFileMock).toHaveBeenCalledWith(
      "papercut-unfolded.svg",
      "image/svg+xml",
      "<svg></svg>",
    );
  });

  it("shows replay error and reset clears state", async () => {
    replayScenarioMock.mockRejectedValueOnce(new Error("boom"));
    render(<App />);

    fireEvent.click(screen.getByText("Replay"));
    await waitFor(() => {
      expect(screen.getByText("boom")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText("Add Demo Fold"));
    fireEvent.click(screen.getByText("Reset"));
    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();
  });

  it("falls back to unknown error message for non-error throws", async () => {
    replayScenarioMock.mockRejectedValueOnce("bad");
    render(<App />);
    fireEvent.click(screen.getByText("Replay"));
    await waitFor(() => {
      expect(screen.getByText("Unknown replay error")).toBeInTheDocument();
    });
  });

  it("disables svg export before replay result exists", () => {
    render(<App />);
    const svgButton = screen.getByText("Export Unfolded SVG");
    expect(svgButton).toBeDisabled();
    fireEvent.click(svgButton);
    expect(unfoldedPolygonsToSvgMock).not.toHaveBeenCalled();
    expect(downloadTextFileMock).not.toHaveBeenCalled();
  });

  it("validates fold input and appends fold from inputs", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Fold P2 Y"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByText("Add Fold From Inputs"));
    expect(screen.getByText("Fold line points must not be identical")).toBeInTheDocument();
    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Fold P2 Y"), {
      target: { value: "300" },
    });
    fireEvent.click(screen.getByText("Add Fold From Inputs"));
    expect(screen.queryByText("Fold line points must not be identical")).not.toBeInTheDocument();
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
  });

  it("validates rectangle cut input and appends cut from inputs", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Cut W"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByText("Add Rect Cut From Inputs"));
    expect(screen.getByText("Cut rectangle width and height must be positive")).toBeInTheDocument();
    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Cut W"), {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByLabelText("Cut H"), {
      target: { value: "20" },
    });
    fireEvent.click(screen.getByText("Add Rect Cut From Inputs"));
    expect(
      screen.queryByText("Cut rectangle width and height must be positive"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
  });

  it("updates all fold and cut form controls", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Fold P1 X"), {
      target: { value: "140" },
    });
    fireEvent.change(screen.getByLabelText("Fold P1 Y"), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText("Fold P2 X"), {
      target: { value: "160" },
    });
    fireEvent.change(screen.getByLabelText("Fold Side"), {
      target: { value: "negative" },
    });
    fireEvent.change(screen.getByLabelText("Fold Kind"), {
      target: { value: "mountain" },
    });
    fireEvent.change(screen.getByLabelText("Cut X"), {
      target: { value: "100" },
    });
    fireEvent.change(screen.getByLabelText("Cut Y"), {
      target: { value: "110" },
    });
    fireEvent.change(screen.getByLabelText("Circle CX"), {
      target: { value: "130" },
    });
    fireEvent.change(screen.getByLabelText("Circle CY"), {
      target: { value: "140" },
    });
    fireEvent.change(screen.getByLabelText("Circle R"), {
      target: { value: "25" },
    });
    fireEvent.change(screen.getByLabelText("Circle Segments"), {
      target: { value: "16" },
    });

    expect((screen.getByLabelText("Fold P1 X") as HTMLInputElement).value).toBe("140");
    expect((screen.getByLabelText("Fold P1 Y") as HTMLInputElement).value).toBe("10");
    expect((screen.getByLabelText("Fold P2 X") as HTMLInputElement).value).toBe("160");
    expect((screen.getByLabelText("Fold Side") as HTMLSelectElement).value).toBe("negative");
    expect((screen.getByLabelText("Fold Kind") as HTMLSelectElement).value).toBe("mountain");
    expect((screen.getByLabelText("Cut X") as HTMLInputElement).value).toBe("100");
    expect((screen.getByLabelText("Cut Y") as HTMLInputElement).value).toBe("110");
    expect((screen.getByLabelText("Circle CX") as HTMLInputElement).value).toBe("130");
    expect((screen.getByLabelText("Circle CY") as HTMLInputElement).value).toBe("140");
    expect((screen.getByLabelText("Circle R") as HTMLInputElement).value).toBe("25");
    expect((screen.getByLabelText("Circle Segments") as HTMLInputElement).value).toBe("16");
  });

  it("picks fold points on canvas", () => {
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

    fireEvent.click(screen.getByText("Pick Fold Points On Canvas"));
    fireEvent.click(canvas, { clientX: 30, clientY: 40 });
    fireEvent.click(canvas, { clientX: 270, clientY: 260 });

    expect((screen.getByLabelText("Fold P1 X") as HTMLInputElement).value).toBe("30");
    expect((screen.getByLabelText("Fold P1 Y") as HTMLInputElement).value).toBe("40");
    expect((screen.getByLabelText("Fold P2 X") as HTMLInputElement).value).toBe("270");
    expect((screen.getByLabelText("Fold P2 Y") as HTMLInputElement).value).toBe("260");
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

    fireEvent.mouseDown(canvas, { clientX: 10, clientY: 10 });
    fireEvent.mouseMove(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 20, clientY: 20 });
    expect(
      screen.queryByText("Drag rectangle needs non-zero width and height"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Draw Rect Cut On Canvas"));
    fireEvent.mouseMove(canvas, { clientX: 30, clientY: 30 });
    fireEvent.mouseUp(canvas, { clientX: 30, clientY: 30 });
    fireEvent.mouseDown(canvas, { clientX: 50, clientY: 60 });
    fireEvent.mouseMove(canvas, { clientX: 100, clientY: 120 });
    fireEvent.mouseUp(canvas, { clientX: 50, clientY: 60 });
    expect(screen.getByText("Drag rectangle needs non-zero width and height")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Draw Rect Cut On Canvas"));
    fireEvent.mouseDown(canvas, { clientX: 60, clientY: 70 });
    fireEvent.mouseMove(canvas, { clientX: 110, clientY: 130 });
    fireEvent.mouseUp(canvas, { clientX: 110, clientY: 130 });

    expect((screen.getByLabelText("Cut X") as HTMLInputElement).value).toBe("60");
    expect((screen.getByLabelText("Cut Y") as HTMLInputElement).value).toBe("70");
    expect((screen.getByLabelText("Cut W") as HTMLInputElement).value).toBe("50");
    expect((screen.getByLabelText("Cut H") as HTMLInputElement).value).toBe("60");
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

    fireEvent.click(screen.getByText("Pick Fold Points On Canvas"));
    fireEvent.click(canvas, { clientX: 12, clientY: 21 });
    expect((screen.getByLabelText("Fold P1 X") as HTMLInputElement).value).toBe("300");
    expect((screen.getByLabelText("Fold P1 Y") as HTMLInputElement).value).toBe("300");
  });

  it("validates and appends circle cut from inputs", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("Circle R"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByText("Add Circle Cut From Inputs"));
    expect(screen.getByText("Cut circle radius must be positive")).toBeInTheDocument();
    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Circle R"), {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByLabelText("Circle Segments"), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByText("Add Circle Cut From Inputs"));
    expect(screen.getByText("Cut circle segments must be >= 3")).toBeInTheDocument();
    expect(screen.getByText("Current steps: 0")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Circle Segments"), {
      target: { value: "8" },
    });
    fireEvent.click(screen.getByText("Add Circle Cut From Inputs"));
    expect(screen.queryByText("Cut circle segments must be >= 3")).not.toBeInTheDocument();
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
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

    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(screen.getByText("Freehand cut requires at least 3 points")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Draw Freehand Cut On Canvas"));
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 40, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 80, clientY: 20 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(screen.getByText("Polygon requires at least 3 vertices")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Clear Freehand Path"));
    fireEvent.click(screen.getByText("Draw Freehand Cut On Canvas"));
    fireEvent.mouseDown(canvas, { clientX: 20, clientY: 20 });
    fireEvent.mouseMove(canvas, { clientX: 40, clientY: 40 });
    fireEvent.mouseMove(canvas, { clientX: 60, clientY: 20 });
    fireEvent.mouseUp(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(screen.getByText("Commit Freehand Cut"));

    expect(screen.queryByText("Polygon requires at least 3 vertices")).not.toBeInTheDocument();
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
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

    fireEvent.click(screen.getByText("Draw Freehand Cut On Canvas"));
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

    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Polygon cut requires at least 3 points")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Draw Polygon Cut On Canvas"));
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    expect(document.querySelector(".polygonGuide")).toBeTruthy();
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Polygon degenerates after deduplication")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Clear Polygon Path"));
    expect(document.querySelector(".polygonGuide")).toBeNull();

    fireEvent.click(screen.getByText("Draw Polygon Cut On Canvas"));
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(canvas, { clientX: 40, clientY: 90 });
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.queryByText("Polygon degenerates after deduplication")).not.toBeInTheDocument();
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
  });

  it("handles non-error polygon conversion failure and supports undo redo remove", () => {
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

    fireEvent.click(screen.getByText("Draw Polygon Cut On Canvas"));
    fireEvent.click(canvas, { clientX: 20, clientY: 20 });
    fireEvent.click(canvas, { clientX: 80, clientY: 40 });
    fireEvent.click(canvas, { clientX: 40, clientY: 90 });
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(screen.getByText("Invalid polygon path")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Add Demo Fold"));
    fireEvent.click(screen.getByText("Add Demo Cut"));
    expect(screen.getByText("Current steps: 2")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Undo"));
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Redo"));
    expect(screen.getByText("Current steps: 2")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Remove Step 0"));
    expect(screen.getByText("Current steps: 1")).toBeInTheDocument();
  });

  it("validates and applies paper size changes", () => {
    render(<App />);
    const canvas = screen.getByTestId("canvas-svg");

    fireEvent.change(screen.getByLabelText("Paper Width"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByText("Set Paper Size"));
    expect(screen.getByText("Paper width and height must be positive")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Paper Width"), {
      target: { value: "400" },
    });
    fireEvent.change(screen.getByLabelText("Paper Height"), {
      target: { value: "500" },
    });
    fireEvent.click(screen.getByText("Set Paper Size"));

    expect(screen.queryByText("Paper width and height must be positive")).not.toBeInTheDocument();
    expect(canvas.getAttribute("viewBox")).toBe("0 0 400 500");
    expect((screen.getByLabelText("Paper Width") as HTMLInputElement).value).toBe("400");
    expect((screen.getByLabelText("Paper Height") as HTMLInputElement).value).toBe("500");
  });
});
