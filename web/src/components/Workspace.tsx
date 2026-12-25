import { type PointerEvent, useMemo, useState } from "react";
import type { Point, Replay, Step, Tool } from "../domain/types";
import { gripPoints, snap } from "../geometry/folds";
import type { Gesture } from "../geometry/gesture";
import { boundsOf, distance, pad, toPathData } from "../geometry/points";

const GRIP_PIXELS = 18;
const CLOSE_PIXELS = 14;

type Props = {
  tool: Tool;
  label: string;
  settled: Replay;
  shown: Replay;
  gesture: Gesture | null;
  draft: Step | null;
  onGesture: (gesture: Gesture | null) => void;
  onCommit: (gesture: Gesture) => void;
};

export default function Workspace(props: Props): JSX.Element {
  const { tool, settled, shown, gesture, draft, onGesture, onCommit } = props;
  const [hover, setHover] = useState<Point | null>(null);

  const grips = useMemo(() => gripPoints(settled.hull), [settled.hull]);
  const view = useMemo(
    () => pad(boundsOf(settled.hull) ?? { x: 0, y: 0, w: 1, h: 1 }, 0.14),
    [settled.hull],
  );
  const reach = Math.max(view.w, view.h) / 100;
  const folding = tool === "fold" || tool === "crease";

  const locate = (event: PointerEvent<SVGSVGElement>, x = event.clientX, y = event.clientY) => {
    const matrix = event.currentTarget.getScreenCTM()!.inverse();
    const { x: px, y: py } = new DOMPoint(x, y).matrixTransform(matrix);
    return { point: { x: px, y: py }, pixel: matrix.a };
  };

  const handleDown = (event: PointerEvent<SVGSVGElement>): void => {
    if (event.button !== 0 || !event.isPrimary) return;
    const { point, pixel } = locate(event);
    if (tool === "polygon") {
      const placed = gesture?.points.slice(0, -1) ?? [];
      if (placed.length >= 3 && distance(placed[0], point) < pixel * CLOSE_PIXELS) {
        onCommit({ points: placed, pixel });
      } else {
        onGesture({ points: [...placed, point, point], pixel });
      }
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const start = folding ? snap(point, grips, pixel * GRIP_PIXELS) : point;
    onGesture({ points: [start], pixel });
  };

  const handleMove = (event: PointerEvent<SVGSVGElement>): void => {
    if (!event.isPrimary) return;
    const { point, pixel } = locate(event);
    const target = folding ? snap(point, grips, pixel * GRIP_PIXELS) : point;
    setHover(target);
    if (!gesture) return;
    if (tool === "freehand") {
      const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
      const added = samples.length
        ? samples.map((sample) => locate(event, sample.clientX, sample.clientY).point)
        : [point];
      onGesture({ points: [...gesture.points, ...added], pixel });
    } else if (tool === "polygon") {
      onGesture({ points: [...gesture.points.slice(0, -1), point], pixel });
    } else {
      onGesture({ points: [gesture.points[0], target], pixel });
    }
  };

  const handleUp = (): void => {
    if (gesture && tool !== "polygon") onCommit(gesture);
  };

  const outline = draft?.type === "cut" ? toPathData(draft.paths) : null;
  const trail = gesture && (tool === "freehand" || tool === "polygon");
  const start = gesture?.points[0];
  const end = gesture?.points[gesture.points.length - 1];

  return (
    <svg
      className={`workspace ${tool}`}
      role="img"
      aria-label={props.label}
      viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={() => onGesture(null)}
      onPointerLeave={() => setHover(null)}
    >
      {shown.layers.map((layer, index) => (
        <path
          key={index}
          className={layer.back ? "layer back" : "layer"}
          fillRule="evenodd"
          d={layer.path}
        />
      ))}
      {folding &&
        !gesture &&
        grips.map((grip) => (
          <circle
            key={`${grip.x} ${grip.y}`}
            className={hover?.x === grip.x && hover.y === grip.y ? "grip near" : "grip"}
            cx={grip.x}
            cy={grip.y}
            r={reach}
          />
        ))}
      {tool === "fold" && start && end && (
        <g className="pull">
          <path d={`M${start.x} ${start.y}L${end.x} ${end.y}`} />
          <circle cx={start.x} cy={start.y} r={reach * 0.7} />
          <circle className="hand" cx={end.x} cy={end.y} r={reach * 1.3} />
        </g>
      )}
      {draft?.type === "fold" && tool === "crease" && (
        <path
          className="creaseLine"
          d={`M${draft.line.p1.x} ${draft.line.p1.y}L${draft.line.p2.x} ${draft.line.p2.y}`}
        />
      )}
      {outline && <path className="cutLine" d={outline} />}
      {trail && (
        <polyline
          className="cutLine"
          points={gesture.points.map((point) => `${point.x},${point.y}`).join(" ")}
        />
      )}
      {tool === "polygon" &&
        gesture?.points
          .slice(0, -1)
          .map((point, index) => (
            <circle
              key={index}
              className={index === 0 ? "corner first" : "corner"}
              cx={point.x}
              cy={point.y}
              r={index === 0 ? reach * 1.2 : reach * 0.7}
            />
          ))}
    </svg>
  );
}
