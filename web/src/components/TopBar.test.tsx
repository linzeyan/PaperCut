import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Scenario } from "../domain/types";
import TopBar from "./TopBar";

const scenario: Scenario = {
  version: 1,
  paper: { width: 300, height: 200 },
  steps: [],
};

const defaultProps = {
  scenario,
  canUndo: false,
  canRedo: false,
  result: null,
  locale: "en" as const,
  onUndo: vi.fn(),
  onRedo: vi.fn(),
  onReset: vi.fn(),
  onSetPaperSize: vi.fn().mockReturnValue(true),
  onExportJson: vi.fn(),
  onExportSvg: vi.fn(),
  onLocaleChange: vi.fn(),
};

describe("TopBar", () => {
  it("renders title and paper size pill", () => {
    render(<TopBar {...defaultProps} />);
    expect(screen.getByText("PaperCut")).toBeInTheDocument();
    expect(screen.getByTestId("paper-size-pill")).toHaveTextContent("300 × 200");
  });

  it("undo button is disabled when canUndo=false, enabled when true", () => {
    const { rerender } = render(<TopBar {...defaultProps} />);
    expect(screen.getByText("Undo")).toBeDisabled();
    rerender(<TopBar {...defaultProps} canUndo={true} />);
    expect(screen.getByText("Undo")).toBeEnabled();
  });

  it("calls onUndo/onRedo/onReset", () => {
    const onUndo = vi.fn();
    const onRedo = vi.fn();
    const onReset = vi.fn();
    render(
      <TopBar
        {...defaultProps}
        canUndo={true}
        canRedo={true}
        onUndo={onUndo}
        onRedo={onRedo}
        onReset={onReset}
      />,
    );
    fireEvent.click(screen.getByText("Undo"));
    expect(onUndo).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Redo"));
    expect(onRedo).toHaveBeenCalled();
    fireEvent.click(screen.getByText("Reset"));
    expect(onReset).toHaveBeenCalled();
  });

  it("opens paper size form on pill click and calls onSetPaperSize", () => {
    const onSetPaperSize = vi.fn().mockReturnValue(true);
    render(<TopBar {...defaultProps} onSetPaperSize={onSetPaperSize} />);
    fireEvent.click(screen.getByTestId("paper-size-pill"));
    fireEvent.change(screen.getByLabelText("Paper Width"), { target: { value: "400" } });
    fireEvent.change(screen.getByLabelText("Paper Height"), { target: { value: "500" } });
    fireEvent.click(screen.getByText("Set Paper Size"));
    expect(onSetPaperSize).toHaveBeenCalledWith(400, 500);
    // Form closes on success
    expect(screen.getByTestId("paper-size-pill")).toBeInTheDocument();
  });

  it("keeps form open when onSetPaperSize returns false", () => {
    const onSetPaperSize = vi.fn().mockReturnValue(false);
    render(<TopBar {...defaultProps} onSetPaperSize={onSetPaperSize} />);
    fireEvent.click(screen.getByTestId("paper-size-pill"));
    fireEvent.click(screen.getByText("Set Paper Size"));
    expect(screen.getByLabelText("Paper Width")).toBeInTheDocument();
  });

  it("cancel button closes form", () => {
    render(<TopBar {...defaultProps} />);
    fireEvent.click(screen.getByTestId("paper-size-pill"));
    fireEvent.click(screen.getByText("Cancel"));
    expect(screen.getByTestId("paper-size-pill")).toBeInTheDocument();
  });

  it("export dropdown opens and triggers callbacks", () => {
    const onExportJson = vi.fn();
    const onExportSvg = vi.fn();
    const result = { folded_silhouette: [], unfolded_result: [], piece_count: 1 };
    render(
      <TopBar
        {...defaultProps}
        result={result}
        onExportJson={onExportJson}
        onExportSvg={onExportSvg}
      />,
    );
    fireEvent.click(screen.getByText(/Export ▾/));
    fireEvent.click(screen.getByText("Export Scenario JSON"));
    expect(onExportJson).toHaveBeenCalled();

    fireEvent.click(screen.getByText(/Export ▾/));
    fireEvent.click(screen.getByText("Export Unfolded SVG"));
    expect(onExportSvg).toHaveBeenCalled();
  });

  it("svg export button is disabled when result is null", () => {
    render(<TopBar {...defaultProps} result={null} />);
    fireEvent.click(screen.getByText(/Export ▾/));
    expect(screen.getByText("Export Unfolded SVG")).toBeDisabled();
  });

  it("calls onLocaleChange when locale selector changes", () => {
    const onLocaleChange = vi.fn();
    render(<TopBar {...defaultProps} onLocaleChange={onLocaleChange} />);
    fireEvent.change(screen.getByTestId("locale-select"), { target: { value: "zh-TW" } });
    expect(onLocaleChange).toHaveBeenCalledWith("zh-TW");
  });
});
