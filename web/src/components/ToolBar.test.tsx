import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ActiveTool } from "../App";
import ToolBar from "./ToolBar";

describe("ToolBar", () => {
  it("renders all 5 tool buttons", () => {
    render(<ToolBar activeTool="fold" locale="en" onSelectTool={() => {}} />);
    expect(screen.getByText("Fold")).toBeInTheDocument();
    expect(screen.getByText("Rect Cut")).toBeInTheDocument();
    expect(screen.getByText("Circle Cut")).toBeInTheDocument();
    expect(screen.getByText("Freehand")).toBeInTheDocument();
    expect(screen.getByText("Polygon")).toBeInTheDocument();
  });

  it("applies active class to active tool button", () => {
    render(<ToolBar activeTool="circleCut" locale="en" onSelectTool={() => {}} />);
    const circleBtn = screen.getByText("Circle Cut").closest("button");
    expect(circleBtn?.className).toContain("active");
    const foldBtn = screen.getByText("Fold").closest("button");
    expect(foldBtn?.className).not.toContain("active");
  });

  it("calls onSelectTool with correct tool when clicked", () => {
    const onSelectTool = vi.fn();
    render(<ToolBar activeTool="fold" locale="en" onSelectTool={onSelectTool} />);
    fireEvent.click(screen.getByText("Polygon"));
    expect(onSelectTool).toHaveBeenCalledWith("polygon" satisfies ActiveTool);
  });

  it("renders labels in zh-TW locale", () => {
    render(<ToolBar activeTool="fold" locale="zh-TW" onSelectTool={() => {}} />);
    expect(screen.getByText("折疊")).toBeInTheDocument();
  });
});
