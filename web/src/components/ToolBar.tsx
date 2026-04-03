import type { ActiveTool } from "../App";
import type { Locale } from "../i18n";
import { t } from "../i18n";

type Props = {
  activeTool: ActiveTool;
  locale: Locale;
  onSelectTool: (tool: ActiveTool) => void;
};

function FoldIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <line x1="2" y1="5" x2="16" y2="5" />
      <line x1="9" y1="1" x2="9" y2="17" strokeDasharray="3 2" />
      <line x1="2" y1="13" x2="16" y2="13" />
    </svg>
  );
}

function RectIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <rect x="3" y="4" width="12" height="10" rx="1" />
    </svg>
  );
}

function CircleIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <circle cx="9" cy="9" r="6" />
    </svg>
  );
}

function FreehandIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 13 C4 8, 6 11, 9 7 S13 3, 16 5" />
    </svg>
  );
}

function PolygonIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    >
      <polygon points="9,2 16,7 13,15 5,15 2,7" />
    </svg>
  );
}

const TOOLS: { tool: ActiveTool; labelKey: string; Icon: () => JSX.Element }[] = [
  { tool: "fold", labelKey: "tool.fold", Icon: FoldIcon },
  { tool: "rectCut", labelKey: "tool.rectCut", Icon: RectIcon },
  { tool: "circleCut", labelKey: "tool.circleCut", Icon: CircleIcon },
  { tool: "freehand", labelKey: "tool.freehand", Icon: FreehandIcon },
  { tool: "polygon", labelKey: "tool.polygon", Icon: PolygonIcon },
];

export default function ToolBar({ activeTool, locale, onSelectTool }: Props): JSX.Element {
  return (
    <div style={{ display: "flex", flexDirection: "column", paddingTop: 8 }}>
      {TOOLS.map(({ tool, labelKey, Icon }) => (
        <button
          key={tool}
          className={`toolBtn${activeTool === tool ? " active" : ""}`}
          onClick={() => onSelectTool(tool)}
        >
          <span style={{ width: 20, display: "flex", justifyContent: "center" }}>
            <Icon />
          </span>
          <span>{t(locale, labelKey)}</span>
        </button>
      ))}
    </div>
  );
}
