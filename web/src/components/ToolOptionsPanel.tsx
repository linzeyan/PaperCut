import { useState } from "react";
import type { ActiveTool } from "../App";
import type { FoldKind, FoldSide } from "../domain/types";
import type { Locale } from "../i18n";
import { t } from "../i18n";

type Props = {
  activeTool: ActiveTool;
  foldForm: { side: FoldSide; kind: FoldKind };
  freehandPointCount: number;
  polygonPointCount: number;
  locale: Locale;
  onFoldFormChange: (form: { side: FoldSide; kind: FoldKind }) => void;
  onApplySymmetricFolds: (n: number) => void;
  onCommitFreehand: () => void;
  onClearFreehand: () => void;
  onCommitPolygon: () => void;
  onClearPolygon: () => void;
};

export default function ToolOptionsPanel(props: Props): JSX.Element {
  const { activeTool, foldForm, locale } = props;
  const tt = (key: string, vars?: Record<string, string | number>) => t(locale, key, vars);
  const [symN, setSymN] = useState(2);

  if (activeTool === "fold") {
    return (
      <div className="toolOptions">
        <label>
          {tt("label.foldSide")}
          <select
            value={foldForm.side}
            onChange={(e) =>
              props.onFoldFormChange({ ...foldForm, side: e.target.value as FoldSide })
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
            onChange={(e) =>
              props.onFoldFormChange({ ...foldForm, kind: e.target.value as FoldKind })
            }
          >
            <option value="valley">{tt("option.valley")}</option>
            <option value="mountain">{tt("option.mountain")}</option>
          </select>
        </label>
        <div className="symFoldDivider" />
        <label aria-label={tt("label.symFoldN")}>
          {tt("label.symFoldN")}
          <select
            value={symN}
            onChange={(e) => setSymN(Number(e.target.value))}
            aria-label={tt("label.symFoldN")}
          >
            <option value={1}>1 ({tt("label.symFoldLayers", { n: 2 })})</option>
            <option value={2}>2 ({tt("label.symFoldLayers", { n: 4 })})</option>
            <option value={3}>3 ({tt("label.symFoldLayers", { n: 8 })})</option>
            <option value={4}>4 ({tt("label.symFoldLayers", { n: 16 })})</option>
          </select>
        </label>
        <button
          className="iconBtn"
          onClick={() => props.onApplySymmetricFolds(symN)}
          aria-label={tt("button.applySymmetricFolds")}
        >
          {tt("button.applySymmetricFolds")}
        </button>
      </div>
    );
  }

  if (activeTool === "rectCut") {
    return <div className="toolOptions" />;
  }

  if (activeTool === "circleCut") {
    return <div className="toolOptions" />;
  }

  if (activeTool === "freehand") {
    return (
      <div className="toolOptions">
        <span style={{ fontSize: 13, color: "#667085" }}>
          {tt("label.freehandPoints", { count: props.freehandPointCount })}
        </span>
        <button className="iconBtn" onClick={props.onCommitFreehand}>
          {tt("button.commitFreehandCut")}
        </button>
        <button className="iconBtn" onClick={props.onClearFreehand}>
          {tt("button.clearFreehandPath")}
        </button>
      </div>
    );
  }

  if (activeTool === "polygon") {
    return (
      <div className="toolOptions">
        <span style={{ fontSize: 13, color: "#667085" }}>
          {tt("label.polygonVertices", { count: props.polygonPointCount })}
        </span>
        <button className="iconBtn" onClick={props.onCommitPolygon}>
          {tt("button.commitPolygonCut")}
        </button>
        <button className="iconBtn" onClick={props.onClearPolygon}>
          {tt("button.clearPolygonPath")}
        </button>
      </div>
    );
  }

  return <div className="toolOptions" />;
}
