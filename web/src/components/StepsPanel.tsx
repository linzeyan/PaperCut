import type { FoldStep, Step } from "../domain/types";
import type { Locale } from "../i18n";
import { t } from "../i18n";

type Props = {
  steps: Step[];
  locale: Locale;
  onRemove: (index: number) => void;
};

function getCutShape(step: { paths: { vertices: unknown[] }[] }): string {
  const firstPath = step.paths[0];
  if (!firstPath) return "polygon";
  const count = firstPath.vertices.length;
  if (count === 4) return "rect";
  if (count >= 8) return "circle";
  return "polygon";
}

function foldSummary(step: FoldStep): string {
  const { p1, p2 } = step.line;
  return `(${p1.x},${p1.y})→(${p2.x},${p2.y}) · ${step.kind}`;
}

export default function StepsPanel({ steps, locale, onRemove }: Props): JSX.Element {
  const tt = (key: string) => t(locale, key);

  if (steps.length === 0) {
    return (
      <ol className="stepList">
        <li className="stepsEmpty">{tt("app.noSteps")}</li>
      </ol>
    );
  }

  return (
    <ol className="stepList">
      {steps.map((step, index) => (
        <li key={`step-${index}-${step.type}`} className="stepCard">
          {step.type === "fold" ? (
            <span className="stepBadge fold">Fold</span>
          ) : (
            <span className="stepBadge cut">Cut</span>
          )}
          <span className="stepSummary">
            {step.type === "fold"
              ? foldSummary(step)
              : `${getCutShape(step)} · ${step.paths.length} path(s)`}
          </span>
          <button
            className="removeBtn"
            aria-label={`Remove step ${index}`}
            onClick={() => onRemove(index)}
          >
            ✕
          </button>
        </li>
      ))}
    </ol>
  );
}
