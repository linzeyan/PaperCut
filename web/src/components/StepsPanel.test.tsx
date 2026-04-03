import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Step } from "../domain/types";
import StepsPanel from "./StepsPanel";

const foldStep: Step = {
  type: "fold",
  line: { p1: { x: 10, y: 20 }, p2: { x: 80, y: 90 } },
  side: "positive",
  kind: "valley",
};

const rectCutStep: Step = {
  type: "cut",
  paths: [
    {
      vertices: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
    },
  ],
};

const circleCutStep: Step = {
  type: "cut",
  paths: [{ vertices: Array.from({ length: 10 }, (_, i) => ({ x: i, y: i })) }],
};

const polygonCutStep: Step = {
  type: "cut",
  paths: [
    {
      vertices: [
        { x: 0, y: 0 },
        { x: 5, y: 0 },
        { x: 2, y: 5 },
      ],
    },
  ],
};

const cutWithEmptyPaths: Step = {
  type: "cut",
  paths: [],
};

describe("StepsPanel", () => {
  it("shows empty state when no steps", () => {
    render(<StepsPanel steps={[]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText("No steps yet. Pick a tool to start.")).toBeInTheDocument();
  });

  it("renders fold step card with summary", () => {
    render(<StepsPanel steps={[foldStep]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText("Fold")).toBeInTheDocument();
    expect(screen.getByText("(10,20)→(80,90) · valley")).toBeInTheDocument();
  });

  it("renders rect cut step (4 vertices)", () => {
    render(<StepsPanel steps={[rectCutStep]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText("Cut")).toBeInTheDocument();
    expect(screen.getByText(/rect · 1 path/)).toBeInTheDocument();
  });

  it("renders circle cut step (>=8 vertices)", () => {
    render(<StepsPanel steps={[circleCutStep]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText(/circle · 1 path/)).toBeInTheDocument();
  });

  it("renders polygon cut step (3 vertices)", () => {
    render(<StepsPanel steps={[polygonCutStep]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText(/polygon · 1 path/)).toBeInTheDocument();
  });

  it("renders cut step with empty paths (no firstPath branch)", () => {
    render(<StepsPanel steps={[cutWithEmptyPaths]} locale="en" onRemove={() => {}} />);
    expect(screen.getByText(/polygon · 0 path/)).toBeInTheDocument();
  });

  it("calls onRemove with correct index when remove button clicked", () => {
    const onRemove = vi.fn();
    render(<StepsPanel steps={[foldStep, rectCutStep]} locale="en" onRemove={onRemove} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove step 0" }));
    expect(onRemove).toHaveBeenCalledWith(0);
  });
});
