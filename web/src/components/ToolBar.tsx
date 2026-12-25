import { useState } from "react";
import type { FoldStep, PaperSize, Tool } from "../domain/types";
import { radialFolds, rectangleFolds, triangleFolds } from "../geometry/folds";
import type { Translate } from "../i18n";
import { PetalsIcon, RectangleIcon, ToolIcon, TriangleIcon } from "./icons";

const TOOLS: Tool[] = ["fold", "crease", "freehand", "polygon", "rect", "circle"];
const HALVINGS = [1, 2, 3, 4, 5, 6];
const PRESETS = [
  { name: "rectangle", counts: HALVINGS, folds: rectangleFolds, PresetIcon: RectangleIcon },
  { name: "triangle", counts: HALVINGS, folds: triangleFolds, PresetIcon: TriangleIcon },
  { name: "petals", counts: [4, 5, 6, 8], folds: radialFolds, PresetIcon: PetalsIcon },
] as const;

type Props = {
  tool: Tool;
  paper: PaperSize;
  polygonPoints: number;
  t: Translate;
  onSelect: (tool: Tool) => void;
  onPreset: (steps: FoldStep[]) => void;
  onCommitPolygon: () => void;
  onCancelPolygon: () => void;
};

export default function ToolBar(props: Props): JSX.Element {
  const { tool, paper, polygonPoints, t } = props;
  const [chosen, setChosen] = useState<(typeof PRESETS)[number]["name"]>("rectangle");
  const presets = PRESETS.filter(({ name }) => name !== "triangle" || paper.width === paper.height);
  const preset = presets.find(({ name }) => name === chosen) ?? presets[0];
  return (
    <div className="toolBar">
      <div className="tools" role="group" aria-label={t("tool.label")}>
        {TOOLS.map((name) => (
          <button
            key={name}
            type="button"
            className="tool"
            aria-pressed={tool === name}
            onClick={() => props.onSelect(name)}
          >
            <ToolIcon tool={name} />
            {t(`tool.${name}`)}
          </button>
        ))}
      </div>
      {(tool === "fold" || tool === "crease") && (
        <div className="options presets" role="group" aria-label={t("preset.label")}>
          <div className="presetKinds">
            {presets.map(({ name }) => (
              <button
                key={name}
                type="button"
                className="presetKind"
                aria-pressed={name === preset.name}
                onClick={() => setChosen(name)}
              >
                {t(`preset.${name}`)}
              </button>
            ))}
          </div>
          <div className="presetCounts">
            {preset.counts.map((n) => (
              <button
                key={n}
                type="button"
                className="preset"
                aria-label={t(`preset.${preset.name}.n`, { n })}
                onClick={() => props.onPreset(preset.folds(paper, n))}
              >
                <preset.PresetIcon n={n} />
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
      {tool === "polygon" && polygonPoints > 0 && (
        <div className="options">
          <button
            type="button"
            className="button primary"
            disabled={polygonPoints < 3}
            onClick={props.onCommitPolygon}
          >
            {t("action.cutPolygon")}
          </button>
          <button type="button" className="button" onClick={props.onCancelPolygon}>
            {t("action.cancel")}
          </button>
        </div>
      )}
    </div>
  );
}
