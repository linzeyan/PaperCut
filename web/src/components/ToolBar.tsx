import type { Tool } from "../domain/types";
import type { MessageKey, Translate } from "../i18n";
import { PresetIcon, ToolIcon } from "./icons";

const TOOLS: Tool[] = ["fold", "freehand", "polygon", "rect", "circle"];
const PRESETS = [1, 2, 4, 5, 6, 8];

type Props = {
  tool: Tool;
  polygonPoints: number;
  t: Translate;
  onSelect: (tool: Tool) => void;
  onPreset: (sectors: number) => void;
  onCommitPolygon: () => void;
  onCancelPolygon: () => void;
};

export default function ToolBar(props: Props): JSX.Element {
  const { tool, polygonPoints, t } = props;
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
      {tool === "fold" && (
        <div className="options" role="group" aria-label={t("preset.label")}>
          {PRESETS.map((sectors) => (
            <button
              key={sectors}
              type="button"
              className="preset"
              onClick={() => props.onPreset(sectors)}
            >
              <PresetIcon sectors={sectors} />
              {t(`preset.${sectors}` as MessageKey)}
            </button>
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
