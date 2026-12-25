import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import StepList from "./components/StepList";
import ToolBar from "./components/ToolBar";
import TopBar from "./components/TopBar";
import Workspace from "./components/Workspace";
import { DownloadIcon, RedoIcon, SheetIcon, UndoIcon } from "./components/icons";
import { addStep, blankScenario, parseScenario, removeStep } from "./domain/scenario";
import { keep, recall, useKept } from "./domain/storage";
import type { FoldStep, PaperSize, Scenario, Step, Tool } from "./domain/types";
import { useHistory } from "./domain/useHistory";
import { download, sheetToPng, sheetToSvg } from "./export/files";
import { replay } from "./geometry/core";
import { type Gesture, gestureToStep } from "./geometry/gesture";
import {
  detectLocale,
  type Locale,
  type MessageKey,
  rememberLocale,
  type Translate,
  translator,
} from "./i18n";

const WORK_KEY = "papercut.work";

const MISSED: Partial<Record<Tool, MessageKey>> = {
  fold: "notice.foldMisses",
  crease: "notice.creaseMisses",
};

function readScenario(json: string): Scenario | null {
  const scenario = parseScenario(json);
  if (!scenario) return null;
  try {
    replay(scenario);
    return scenario;
  } catch {
    return null;
  }
}

export default function App(): JSX.Element {
  const [locale, setLocale] = useState<Locale>(detectLocale);
  const t: Translate = useMemo(() => translator(locale), [locale]);
  const history = useHistory<Scenario>(
    () => readScenario(recall(WORK_KEY) ?? "") ?? blankScenario(),
  );
  const { current: scenario, push, undo, redo } = history;
  const [tool, setTool] = useState<Tool>("fold");
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const [notice, setNotice] = useState<MessageKey | null>(null);
  const readyMade = useRef<Step[] | null>(null);

  const settled = useMemo(() => replay(scenario), [scenario]);
  const draft = useMemo(
    () => gesture && gestureToStep(tool, gesture, settled.hull),
    [gesture, settled.hull, tool],
  );
  const shown = useMemo(
    () => (draft && tool !== "crease" ? replay(addStep(scenario, draft)) : settled),
    [draft, scenario, settled, tool],
  );
  const untouched = scenario.steps.length === 0;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t("app.name");
  }, [locale, t]);

  useEffect(() => keep(WORK_KEY, JSON.stringify(scenario)), [scenario]);
  const kept = useKept(WORK_KEY);
  const message = notice ?? (kept || untouched ? null : "notice.notKept");

  const travel = useCallback((move: () => void) => {
    setGesture(null);
    setNotice(null);
    move();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === "Escape") setGesture(null);
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        travel(event.shiftKey ? redo : undo);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [redo, travel, undo]);

  const commit = (finished: Gesture): void => {
    setGesture(null);
    const step = gestureToStep(tool, finished, settled.hull);
    if (!step) return;
    const next = addStep(scenario, step);
    const skip = replay(next).skipped.find(({ index }) => index === scenario.steps.length);
    if (skip) {
      setNotice(
        skip.reason === "tooThick" ? "notice.tooThick" : (MISSED[tool] ?? "notice.cutMisses"),
      );
      return;
    }
    setNotice(null);
    push(next);
  };

  const selectTool = (next: Tool): void => {
    setTool(next);
    setGesture(null);
    setNotice(null);
  };

  const replaceSheet = (next: Scenario): void => {
    setGesture(null);
    const nothingToLose = untouched || scenario.steps === readyMade.current;
    setNotice(nothingToLose ? null : "notice.newSheet");
    push(next);
  };

  const applyPreset = (steps: FoldStep[]): void => {
    replaceSheet({ ...blankScenario(scenario.paper), steps });
    readyMade.current = steps;
  };

  const restart = (paper: PaperSize): void => {
    replaceSheet(blankScenario(paper));
    setTool("fold");
  };

  const openFile = async (file: File): Promise<void> => {
    const opened = readScenario(await file.text());
    if (opened) replaceSheet(opened);
    else setNotice("notice.badFile");
  };

  const saveFile = (): void => {
    const json = JSON.stringify(scenario, null, 2);
    download("papercut.json", new Blob([json], { type: "application/json" }));
  };

  const saveSvg = (): void => {
    const svg = sheetToSvg(settled.unfolded, scenario.paper);
    download("papercut.svg", new Blob([svg], { type: "image/svg+xml" }));
  };

  const savePng = async (): Promise<void> => {
    try {
      download("papercut.png", await sheetToPng(settled.unfolded, scenario.paper));
    } catch {
      setNotice("notice.exportFailed");
    }
  };

  return (
    <div className="app">
      <TopBar
        paper={scenario.paper}
        t={t}
        onPaperChange={restart}
        onOpen={(file) => void openFile(file)}
        onSave={saveFile}
      />
      <main>
        <section className="pane folded" aria-label={t("pane.folded")}>
          <div className="paneHead">
            <h2>{t("pane.folded")}</h2>
            <div className="paneActions">
              <button
                type="button"
                className="button icon"
                aria-label={t("action.undo")}
                title={t("action.undo")}
                disabled={!history.canUndo}
                onClick={() => travel(undo)}
              >
                <UndoIcon />
              </button>
              <button
                type="button"
                className="button icon"
                aria-label={t("action.redo")}
                title={t("action.redo")}
                disabled={!history.canRedo}
                onClick={() => travel(redo)}
              >
                <RedoIcon />
              </button>
              <button
                type="button"
                className="button"
                disabled={untouched}
                onClick={() => restart(scenario.paper)}
              >
                <SheetIcon />
                {t("action.restart")}
              </button>
            </div>
          </div>
          <Workspace
            tool={tool}
            label={t("pane.folded")}
            settled={settled}
            shown={shown}
            gesture={gesture}
            draft={draft}
            onGesture={(next) => {
              setNotice(null);
              setGesture(next);
            }}
            onCommit={commit}
          />
          <p className={message ? "hint notice" : "hint"} role="status">
            {t(message ?? `hint.${tool}`)}
          </p>
          <ToolBar
            tool={tool}
            paper={scenario.paper}
            polygonPoints={gesture ? gesture.points.length - 1 : 0}
            t={t}
            onSelect={selectTool}
            onPreset={applyPreset}
            onCommitPolygon={() =>
              gesture && commit({ ...gesture, points: gesture.points.slice(0, -1) })
            }
            onCancelPolygon={() => setGesture(null)}
          />
        </section>
        <section className="pane unfolded" aria-label={t("pane.unfolded")}>
          <div className="paneHead">
            <h2>{t("pane.unfolded")}</h2>
            <div className="paneActions">
              <button
                type="button"
                className="button"
                aria-label={t("action.downloadSvg")}
                onClick={saveSvg}
              >
                <DownloadIcon />
                {t("action.svg")}
              </button>
              <button
                type="button"
                className="button primary"
                aria-label={t("action.downloadPng")}
                onClick={() => void savePng()}
              >
                <DownloadIcon />
                {t("action.png")}
              </button>
            </div>
          </div>
          <svg
            className="sheet"
            role="img"
            aria-label={t("pane.unfolded")}
            viewBox={`0 0 ${scenario.paper.width} ${scenario.paper.height}`}
          >
            <path fillRule="evenodd" d={shown.unfolded} />
          </svg>
        </section>
      </main>
      <footer>
        <StepList
          steps={scenario.steps}
          skipped={settled.skipped}
          t={t}
          onRemove={(index) => travel(() => push(removeStep(scenario, index)))}
        />
        <select
          aria-label={t("app.language")}
          value={locale}
          onChange={(event) => {
            const next = event.target.value as Locale;
            setLocale(next);
            rememberLocale(next);
          }}
        >
          <option value="zh-TW">繁體中文</option>
          <option value="en">English</option>
        </select>
        <a href={t("app.sponsorUrl")} target="_blank" rel="noopener">
          {t("app.sponsor")}
        </a>
      </footer>
    </div>
  );
}
