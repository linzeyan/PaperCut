import { type ChangeEvent, useState } from "react";
import { isPaperSide, MAX_PAPER, MIN_PAPER } from "../domain/scenario";
import type { PaperSize } from "../domain/types";
import type { Translate } from "../i18n";

type Props = {
  paper: PaperSize;
  t: Translate;
  onPaperChange: (paper: PaperSize) => void;
  onOpen: (file: File) => void;
  onSave: () => void;
};

export default function TopBar(props: Props): JSX.Element {
  const { paper, t } = props;

  const setSide = (side: keyof PaperSize) => (value: number) =>
    props.onPaperChange({ ...paper, [side]: value });

  const openFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) props.onOpen(file);
  };

  return (
    <header className="topBar">
      <h1>
        <img src="./favicon.svg" alt="" width="28" height="28" />
        {t("app.name")}
      </h1>
      <div className="paperSize">
        <span>{t("paper.label")}</span>
        <SideInput
          key={`w${paper.width}`}
          label={t("paper.width")}
          value={paper.width}
          onCommit={setSide("width")}
        />
        <span aria-hidden="true">×</span>
        <SideInput
          key={`h${paper.height}`}
          label={t("paper.height")}
          value={paper.height}
          onCommit={setSide("height")}
        />
        <span aria-hidden="true">mm</span>
      </div>
      <div className="topBarEnd">
        <label className="button quiet">
          {t("action.open")}
          <input
            type="file"
            accept=".json,application/json"
            className="visuallyHidden"
            onChange={openFile}
          />
        </label>
        <button type="button" className="button quiet" onClick={props.onSave}>
          {t("action.save")}
        </button>
      </div>
    </header>
  );
}

type SideInputProps = { label: string; value: number; onCommit: (value: number) => void };

function SideInput({ label, value, onCommit }: SideInputProps): JSX.Element {
  const [text, setText] = useState(String(value));

  const commit = (): void => {
    const next = Number(text);
    if (!isPaperSide(next)) setText(String(value));
    else if (next !== value) onCommit(next);
  };

  return (
    <input
      type="number"
      inputMode="numeric"
      min={MIN_PAPER}
      max={MAX_PAPER}
      aria-label={label}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
    />
  );
}
