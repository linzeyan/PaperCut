import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ActiveTool } from "../App";
import type { FoldKind, FoldSide } from "../domain/types";
import ToolOptionsPanel from "./ToolOptionsPanel";

const foldForm = { side: "positive" as FoldSide, kind: "valley" as FoldKind };
const circleForm = { cx: 100, cy: 100, r: 30, segments: 12 };

const defaultProps = {
  foldForm,
  circleCutForm: circleForm,
  freehandPointCount: 0,
  polygonPointCount: 0,
  locale: "en" as const,
  onFoldFormChange: vi.fn(),
  onCircleFormChange: vi.fn(),
  onAddCircleCut: vi.fn(),
  onApplySymmetricFolds: vi.fn(),
  onCommitFreehand: vi.fn(),
  onClearFreehand: vi.fn(),
  onCommitPolygon: vi.fn(),
  onClearPolygon: vi.fn(),
};

describe("ToolOptionsPanel", () => {
  it("renders fold side and kind selectors for fold tool", () => {
    render(<ToolOptionsPanel {...defaultProps} activeTool="fold" />);
    expect(screen.getByLabelText("Fold Side")).toBeInTheDocument();
    expect(screen.getByLabelText("Fold Kind")).toBeInTheDocument();
  });

  it("renders symmetric fold select and apply button, fires callback", () => {
    const onApply = vi.fn();
    render(
      <ToolOptionsPanel {...defaultProps} activeTool="fold" onApplySymmetricFolds={onApply} />,
    );
    // default N=2
    fireEvent.click(screen.getByText("Apply Symmetric Folds"));
    expect(onApply).toHaveBeenCalledWith(2);

    // change N to 3 and apply
    fireEvent.change(screen.getByRole("combobox", { name: "Symmetric folds" }), {
      target: { value: "3" },
    });
    fireEvent.click(screen.getByText("Apply Symmetric Folds"));
    expect(onApply).toHaveBeenCalledWith(3);
  });

  it("calls onFoldFormChange when side changes", () => {
    const onFoldFormChange = vi.fn();
    render(
      <ToolOptionsPanel {...defaultProps} activeTool="fold" onFoldFormChange={onFoldFormChange} />,
    );
    fireEvent.change(screen.getByLabelText("Fold Side"), { target: { value: "negative" } });
    expect(onFoldFormChange).toHaveBeenCalledWith({ side: "negative", kind: "valley" });
  });

  it("calls onFoldFormChange when kind changes", () => {
    const onFoldFormChange = vi.fn();
    render(
      <ToolOptionsPanel {...defaultProps} activeTool="fold" onFoldFormChange={onFoldFormChange} />,
    );
    fireEvent.change(screen.getByLabelText("Fold Kind"), { target: { value: "mountain" } });
    expect(onFoldFormChange).toHaveBeenCalledWith({ side: "positive", kind: "mountain" });
  });

  it("renders empty div for rectCut tool", () => {
    const { container } = render(<ToolOptionsPanel {...defaultProps} activeTool="rectCut" />);
    expect(container.querySelector(".toolOptions")).toBeTruthy();
    expect(container.querySelectorAll("button").length).toBe(0);
  });

  it("renders circle cut inputs and add button", () => {
    render(<ToolOptionsPanel {...defaultProps} activeTool="circleCut" />);
    expect(screen.getByLabelText("Circle CX")).toBeInTheDocument();
    expect(screen.getByLabelText("Circle CY")).toBeInTheDocument();
    expect(screen.getByLabelText("Circle R")).toBeInTheDocument();
    expect(screen.getByLabelText("Circle Segments")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Add Circle Cut From Inputs"));
    expect(defaultProps.onAddCircleCut).toHaveBeenCalled();
  });

  it("calls onCircleFormChange when inputs change", () => {
    const onCircleFormChange = vi.fn();
    render(
      <ToolOptionsPanel
        {...defaultProps}
        activeTool="circleCut"
        onCircleFormChange={onCircleFormChange}
      />,
    );
    fireEvent.change(screen.getByLabelText("Circle CX"), { target: { value: "50" } });
    expect(onCircleFormChange).toHaveBeenCalledWith({ ...circleForm, cx: 50 });
    fireEvent.change(screen.getByLabelText("Circle CY"), { target: { value: "60" } });
    expect(onCircleFormChange).toHaveBeenCalledWith({ ...circleForm, cy: 60 });
    fireEvent.change(screen.getByLabelText("Circle R"), { target: { value: "20" } });
    expect(onCircleFormChange).toHaveBeenCalledWith({ ...circleForm, r: 20 });
    fireEvent.change(screen.getByLabelText("Circle Segments"), { target: { value: "8" } });
    expect(onCircleFormChange).toHaveBeenCalledWith({ ...circleForm, segments: 8 });
  });

  it("renders freehand point count and commit/clear buttons", () => {
    render(<ToolOptionsPanel {...defaultProps} activeTool="freehand" freehandPointCount={5} />);
    expect(screen.getByText("5 points captured")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Commit Freehand Cut"));
    expect(defaultProps.onCommitFreehand).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Clear Freehand Path"));
    expect(defaultProps.onClearFreehand).toHaveBeenCalled();
  });

  it("renders polygon vertex count and commit/clear buttons", () => {
    render(<ToolOptionsPanel {...defaultProps} activeTool="polygon" polygonPointCount={4} />);
    expect(screen.getByText("4 vertices")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Commit Polygon Cut"));
    expect(defaultProps.onCommitPolygon).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Clear Polygon Path"));
    expect(defaultProps.onClearPolygon).toHaveBeenCalled();
  });

  it("renders fallback empty div for unknown activeTool", () => {
    const { container } = render(
      <ToolOptionsPanel {...defaultProps} activeTool={"unknown" as ActiveTool} />,
    );
    expect(container.querySelector(".toolOptions")).toBeTruthy();
    expect(container.querySelectorAll("button").length).toBe(0);
    expect(container.querySelectorAll("input").length).toBe(0);
  });
});
