import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import App from "./App";
import type { Point } from "./domain/types";
import * as files from "./export/files";
import { outlinesOf } from "./test/paper";

const folded = (): HTMLElement => screen.getByRole("img", { name: "Folded paper" });
const steps = (): string[] =>
  screen.queryAllByRole("listitem").map((item) => item.textContent ?? "");
const holes = (): number =>
  outlinesOf(
    screen.getByRole("img", { name: "Unfolded" }).querySelector("path")!.getAttribute("d")!,
  ).length - 1;
const button = (name: string): HTMLElement => screen.getByRole("button", { name });

function pointer(type: "pointerDown" | "pointerMove" | "pointerUp", { x, y }: Point): void {
  fireEvent[type](folded(), { clientX: x, clientY: y, button: 0 });
}

function drag(...points: [number, number][]): void {
  const [first, ...rest] = points.map(([x, y]) => ({ x, y }));
  pointer("pointerDown", first);
  rest.forEach((point) => pointer("pointerMove", point));
  pointer("pointerUp", rest[rest.length - 1]);
}

const cutCircle = async (): Promise<void> => {
  await userEvent.click(button("Circle"));
  drag([75, 100], [85, 100]);
};

describe("App", () => {
  it("folds by dragging an edge, cuts on release and shows both halves", async () => {
    render(<App />);
    drag([300, 150], [0, 150]);
    expect(steps()).toEqual(["1Fold"]);

    await cutCircle();
    expect(steps()).toEqual(["1Fold", "2Circle"]);
    expect(holes()).toBe(2);
  });

  it("shows the result while the hand is still moving", async () => {
    render(<App />);
    await userEvent.click(button("Rectangle"));
    pointer("pointerDown", { x: 50, y: 50 });
    pointer("pointerMove", { x: 90, y: 90 });
    expect(holes()).toBe(1);
    expect(steps()).toEqual([]);

    await userEvent.keyboard("{Escape}");
    expect(holes()).toBe(0);
  });

  it("folds along a line drawn across the paper, once the hand lets go", async () => {
    render(<App />);
    await userEvent.click(button("Line fold"));
    pointer("pointerDown", { x: 200, y: 0 });
    pointer("pointerMove", { x: 300, y: 120 });
    expect(folded().querySelectorAll(".layer")).toHaveLength(1);
    pointer("pointerUp", { x: 300, y: 120 });
    expect(steps()).toEqual(["1Fold"]);
    expect(folded().querySelectorAll(".layer")).toHaveLength(2);

    drag([-50, 400], [350, 400]);
    expect(steps()).toEqual(["1Fold"]);
    expect(screen.getByRole("status")).toHaveTextContent("does not cross the paper");
  });

  it("fb20261225i: folds in half as many times as asked, straight or diagonally", async () => {
    render(<App />);
    const grips = (): Element[] => [...folded().querySelectorAll(".grip")];
    const cutTheMiddle = async (): Promise<void> => {
      const middle = (axis: string): number =>
        grips().reduce((sum, grip) => sum + Number(grip.getAttribute(axis)), 0) / grips().length;
      const [x, y] = [middle("cx"), middle("cy")];
      await userEvent.click(button("Circle"));
      drag([x, y], [x + 5, y]);
      await userEvent.click(button("Drag fold"));
    };
    await userEvent.click(button("Straight halves: 6"));
    expect(grips()).toHaveLength(8);
    await cutTheMiddle();
    expect(holes()).toBe(64);

    await userEvent.click(button("Diagonal halves"));
    await userEvent.click(button("Diagonal halves: 6"));
    expect(grips()).toHaveLength(6);
    await cutTheMiddle();
    expect(holes()).toBe(64);
  });

  it("offers diagonal halves only for a square sheet, where the edges meet", async () => {
    render(<App />);
    await userEvent.click(button("Diagonal halves"));
    const width = screen.getByLabelText("Paper width in millimetres");
    await userEvent.clear(width);
    await userEvent.type(width, "200{Enter}");
    expect(screen.queryByRole("button", { name: "Diagonal halves" })).toBeNull();
    expect(button("Straight halves")).toHaveAttribute("aria-pressed", "true");
  });

  it("fb20261225j: goes on folding by hand after a ready-made fold", async () => {
    render(<App />);
    await userEvent.click(button("Line fold"));
    await userEvent.click(button("Petals"));
    await userEvent.click(button("4 petals"));
    expect(steps()).toEqual(["1Fold", "2Fold", "3Fold"]);
    expect(button("Line fold")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Draw a line");

    await userEvent.click(button("6 petals"));
    expect(screen.getByRole("status")).toHaveTextContent("Draw a line");

    drag([-50, 60], [350, 60]);
    expect(steps()).toHaveLength(5);
    expect(screen.getByRole("status")).toHaveTextContent("Draw a line");

    await userEvent.click(button("4 petals"));
    expect(screen.getByRole("status")).toHaveTextContent("Undo brings the previous work back");
  });

  it("closes a polygon on its first point or with the button", async () => {
    render(<App />);
    await userEvent.click(button("Polygon"));
    const corners = [
      { x: 50, y: 50 },
      { x: 100, y: 50 },
      { x: 100, y: 100 },
    ];
    corners.forEach((corner) => pointer("pointerDown", corner));
    pointer("pointerDown", { x: 52, y: 51 });
    expect(steps()).toEqual(["1Polygon"]);

    corners.forEach(({ x, y }) => pointer("pointerDown", { x: x + 120, y }));
    await userEvent.click(button("Cut it out"));
    expect(steps()).toEqual(["1Polygon", "2Polygon"]);
    expect(holes()).toBe(2);
  });

  it("fb20261225d: says why nothing happened instead of losing the paper", async () => {
    render(<App />);
    drag([0, 150], [900, 150]);
    expect(steps()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent("leaves no paper behind");

    await userEvent.click(button("Rectangle"));
    drag([400, 400], [450, 450]);
    expect(steps()).toEqual([]);
    expect(screen.getByRole("status")).toHaveTextContent("did not touch the paper");
  });

  it("undoes and redoes from the keyboard", async () => {
    render(<App />);
    await cutCircle();
    await userEvent.keyboard("{Control>}z{/Control}");
    expect(steps()).toEqual([]);
    await userEvent.keyboard("{Control>}{Shift>}z{/Shift}{/Control}");
    expect(steps()).toEqual(["1Circle"]);
  });

  it("fb20261225f: brings the work back when the paper size was changed by mistake", async () => {
    render(<App />);
    await cutCircle();
    const width = screen.getByLabelText("Paper width in millimetres");
    await userEvent.clear(width);
    await userEvent.type(width, "210{Enter}");
    expect(steps()).toEqual([]);

    await userEvent.click(button("Undo"));
    expect(steps()).toEqual(["1Circle"]);
    expect(screen.getByLabelText("Paper width in millimetres")).toHaveValue(300);
  });

  it("ignores a paper size nobody can fold", async () => {
    render(<App />);
    const width = screen.getByLabelText("Paper width in millimetres");
    await userEvent.clear(width);
    await userEvent.type(width, "0{Enter}");
    expect(width).toHaveValue(300);
  });

  it("marks a cut that lost its paper when an earlier fold was removed", async () => {
    render(<App />);
    drag([300, 150], [-100, 150]);
    await userEvent.click(button("Rectangle"));
    drag([-80, 50], [-60, 90]);
    expect(holes()).toBe(1);

    await userEvent.click(button("Remove step 1, Fold"));
    expect(holes()).toBe(0);
    expect(screen.getByRole("listitem")).toHaveAttribute(
      "title",
      "No effect: this step no longer touches the paper.",
    );
  });

  it("cuts along a freehand stroke", async () => {
    render(<App />);
    await userEvent.click(button("Freehand"));
    drag([50, 50], [90, 50], [90, 90], [50, 90], [50, 50]);
    expect(steps()).toEqual(["1Freehand"]);
    expect(holes()).toBe(1);
  });

  it("switches language and keeps it", async () => {
    const first = render(<App />);
    await userEvent.selectOptions(screen.getByLabelText("Language"), "zh-TW");
    expect(button("方形對摺 4 次")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("zh-TW");
    first.unmount();
    render(<App />);
    expect(button("方形對摺 4 次")).toBeInTheDocument();
  });

  it("points to the SVG when the browser cannot draw the picture", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    render(<App />);
    await userEvent.click(button("Download PNG"));
    expect(await screen.findByText(/Try the SVG instead/)).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("keeps the work over a reload", async () => {
    const first = render(<App />);
    await cutCircle();
    first.unmount();
    render(<App />);
    expect(steps()).toEqual(["1Circle"]);
  });

  it("fb20261226a: stays on the screen and says so when the browser cannot keep the work", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Grab the paper anywhere");
    await cutCircle();
    expect(steps()).toEqual(["1Circle"]);
    expect(screen.getByRole("status")).toHaveTextContent("Press Save before you close the page");
    await userEvent.selectOptions(screen.getByLabelText("Language"), "zh-TW");
    expect(steps()).toEqual(["1圓形"]);
    vi.restoreAllMocks();
  });

  it("fb20261225g: opens a saved file again and keeps what was on the desk in undo", async () => {
    let saved = new Blob();
    vi.spyOn(files, "download").mockImplementation((_, blob) => void (saved = blob));
    render(<App />);
    await cutCircle();
    await userEvent.click(button("Save"));

    await userEvent.click(button("New sheet"));
    await userEvent.upload(screen.getByLabelText("Open"), new File([saved], "papercut.json"));
    await screen.findByText("Circle", { selector: "li" });
    expect(holes()).toBe(1);
    vi.restoreAllMocks();
  });

  it.each([
    ["not JSON", "{"],
    ["another app's file", '{"version":2}'],
    ["a paper without size", '{"version":1,"paper":{},"steps":[]}'],
    [
      "an unknown step",
      '{"version":1,"paper":{"width":100,"height":100},"steps":[{"type":"glue"}]}',
    ],
    [
      "an unknown shape",
      '{"version":1,"paper":{"width":100,"height":100},"steps":[{"type":"cut","shape":"star","paths":[]}]}',
    ],
    [
      "a fold without a side",
      '{"version":1,"paper":{"width":100,"height":100},"steps":[{"type":"fold","line":{"p1":{"x":0,"y":0},"p2":{"x":1,"y":1}}}]}',
    ],
  ])("refuses %s and keeps the work", async (_, json) => {
    render(<App />);
    await cutCircle();
    await userEvent.upload(screen.getByLabelText("Open"), new File([json], "x.json"));
    expect(await screen.findByText("This is not a PaperCut file.")).toBeInTheDocument();
    expect(steps()).toEqual(["1Circle"]);

    drag([200, 200], [210, 200]);
    expect(steps()).toEqual(["1Circle", "2Circle"]);
  });
});
