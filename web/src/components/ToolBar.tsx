import type { FoldStep, PaperSize, Tool } from "../domain/types";
import { halfFolds, radialFolds } from "../geometry/folds";
import type { Translate } from "../i18n";
import { HalvesIcon, PetalsIcon, ToolIcon } from "./icons";

const TOOLS: Tool[] = ["fold", "crease", "freehand", "polygon", "rect", "circle"];
const PRESETS = [
  { name: "halves", counts: [1, 2, 3, 4, 5, 6], folds: halfFolds, PresetIcon: HalvesIcon },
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
          {PRESETS.map(({ name, counts, folds, PresetIcon }) => (
            <div key={name} className="presetRow">
              <span>{t(`preset.${name}`)}</span>
              {counts.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="preset"
                  aria-label={t(`preset.${name}.n`, { n })}
                  onClick={() => props.onPreset(folds(paper, n))}
                >
                  <PresetIcon n={n} />
                  {n}
                </button>
              ))}
            </div>
          ))}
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
