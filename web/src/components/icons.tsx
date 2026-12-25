import type { ReactNode } from "react";
import type { Tool } from "../domain/types";

function Icon({ children }: { children: ReactNode }): JSX.Element {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const TOOL_ICONS: Record<Tool, JSX.Element> = {
  fold: (
    <Icon>
      <path d="M4 4h16v9l-7 7H4z" />
      <path d="M20 13h-7v7" />
    </Icon>
  ),
  crease: (
    <Icon>
      <path d="M4 4h16v16H4z" />
      <path d="M4 14 14 4" strokeDasharray="2.5 3" />
    </Icon>
  ),
  freehand: (
    <Icon>
      <path d="M12 20C5 17 3 11 6 7s8-1 7 3-6 2-4-1 9-5 11 0-2 9-8 11z" />
    </Icon>
  ),
  polygon: (
    <Icon>
      <path d="M12 3.5 20.5 10 17 20H7L3.5 10z" />
    </Icon>
  ),
  rect: (
    <Icon>
      <path d="M4 6h16v12H4z" />
    </Icon>
  ),
  circle: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
    </Icon>
  ),
};

export const ToolIcon = ({ tool }: { tool: Tool }): JSX.Element => TOOL_ICONS[tool];

export const UndoIcon = (): JSX.Element => (
  <Icon>
    <path d="M8 5 4 9l4 4" />
    <path d="M4 9h10a5.5 5.5 0 0 1 0 11h-3" />
  </Icon>
);

export const RedoIcon = (): JSX.Element => (
  <Icon>
    <path d="m16 5 4 4-4 4" />
    <path d="M20 9H10a5.5 5.5 0 0 0 0 11h3" />
  </Icon>
);

export const SheetIcon = (): JSX.Element => (
  <Icon>
    <path d="M5 3.5h9l5 5v12H5z" />
    <path d="M12 11v6M9 14h6" />
  </Icon>
);

export const DownloadIcon = (): JSX.Element => (
  <Icon>
    <path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14" />
  </Icon>
);

export const CloseIcon = (): JSX.Element => (
  <Icon>
    <path d="m7 7 10 10M17 7 7 17" />
  </Icon>
);

function PresetIcon({ wedge, creases = "" }: { wedge: string; creases?: string }): JSX.Element {
  return (
    <svg className="presetIcon" viewBox="0 0 36 36" aria-hidden="true">
      <rect className="presetSheet" width="36" height="36" />
      <path className="presetWedge" d={wedge} />
      <path className="presetCreases" d={creases} />
    </svg>
  );
}

const RECTANGLES = ["18V36", "18V18", "18V9", "9V9", "9V4.5", "4.5V4.5"];
const TRIANGLES = ["36V36", "36L18 18", "18V18", "18L9 9", "9V9", "9L4.5 4.5"];

export const RectangleIcon = ({ n }: { n: number }): JSX.Element => (
  <PresetIcon wedge={`M0 0H${RECTANGLES[n - 1]}H0Z`} />
);

export const TriangleIcon = ({ n }: { n: number }): JSX.Element => (
  <PresetIcon wedge={`M0 0H${TRIANGLES[n - 1]}Z`} />
);

export function PetalsIcon({ n }: { n: number }): JSX.Element {
  const at = (degrees: number, reach = 36): string => {
    const angle = (degrees * Math.PI) / 180;
    return `${(18 + Math.cos(angle) * reach).toFixed(2)} ${(18 - Math.sin(angle) * reach).toFixed(2)}`;
  };
  const sector = 180 / n;
  const creases = Array.from({ length: n }, (_, i) => 90 + sector * i);
  return (
    <PresetIcon
      wedge={`M18 18L${at(90)}L${at(90 + sector / 2, 54)}L${at(90 + sector)}Z`}
      creases={creases.map((angle) => `M${at(angle)}L${at(angle + 180)}`).join("")}
    />
  );
}
