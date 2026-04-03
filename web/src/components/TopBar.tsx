import { useState } from "react";
import type { ReplayResult, Scenario } from "../domain/types";
import type { Locale } from "../i18n";
import { t } from "../i18n";

type Props = {
  scenario: Scenario;
  canUndo: boolean;
  canRedo: boolean;
  result: ReplayResult | null;
  locale: Locale;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onSetPaperSize: (width: number, height: number) => boolean;
  onExportJson: () => void;
  onExportSvg: () => void;
  onLocaleChange: (locale: Locale) => void;
};

export default function TopBar(props: Props): JSX.Element {
  const [editingSize, setEditingSize] = useState(false);
  const [sizeForm, setSizeForm] = useState({
    width: props.scenario.paper.width,
    height: props.scenario.paper.height,
  });
  const [exportOpen, setExportOpen] = useState(false);
  const tt = (key: string) => t(props.locale, key);

  function handleSetSize() {
    const ok = props.onSetPaperSize(sizeForm.width, sizeForm.height);
    if (ok) setEditingSize(false);
  }

  return (
    <header className="topBar">
      <h1>PaperCut</h1>
      {editingSize ? (
        <div className="paperSizeForm">
          <input
            type="number"
            value={sizeForm.width}
            min={1}
            aria-label={tt("label.paperWidth")}
            onChange={(e) => setSizeForm((p) => ({ ...p, width: Number(e.target.value) }))}
          />
          <span>×</span>
          <input
            type="number"
            value={sizeForm.height}
            min={1}
            aria-label={tt("label.paperHeight")}
            onChange={(e) => setSizeForm((p) => ({ ...p, height: Number(e.target.value) }))}
          />
          <button className="iconBtn" onClick={handleSetSize}>
            {tt("button.setPaperSize")}
          </button>
          <button className="iconBtn" onClick={() => setEditingSize(false)}>
            {tt("button.cancel")}
          </button>
        </div>
      ) : (
        <button
          className="paperSizePill"
          data-testid="paper-size-pill"
          onClick={() => {
            setSizeForm({
              width: props.scenario.paper.width,
              height: props.scenario.paper.height,
            });
            setEditingSize(true);
          }}
        >
          {props.scenario.paper.width} × {props.scenario.paper.height}
        </button>
      )}
      <button className="iconBtn" onClick={props.onUndo} disabled={!props.canUndo}>
        {tt("button.undo")}
      </button>
      <button className="iconBtn" onClick={props.onRedo} disabled={!props.canRedo}>
        {tt("button.redo")}
      </button>
      <button className="iconBtn" onClick={props.onReset}>
        {tt("button.reset")}
      </button>
      <div className="topBarSpacer" />
      <div className="exportWrap">
        <button className="iconBtn" onClick={() => setExportOpen((p) => !p)}>
          {tt("button.export")} ▾
        </button>
        {exportOpen && (
          <div className="exportMenu">
            <button
              className="exportMenuItem"
              onClick={() => {
                props.onExportJson();
                setExportOpen(false);
              }}
            >
              {tt("button.exportScenarioJson")}
            </button>
            <button
              className="exportMenuItem"
              disabled={!props.result}
              onClick={() => {
                props.onExportSvg();
                setExportOpen(false);
              }}
            >
              {tt("button.exportUnfoldedSvg")}
            </button>
          </div>
        )}
      </div>
      <select
        value={props.locale}
        onChange={(e) => props.onLocaleChange(e.target.value as Locale)}
        data-testid="locale-select"
      >
        <option value="en">EN</option>
        <option value="zh-TW">繁中</option>
      </select>
    </header>
  );
}
