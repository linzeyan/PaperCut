import type { Replay, Step } from "../domain/types";
import type { Translate } from "../i18n";
import { CloseIcon, ToolIcon } from "./icons";

type Props = {
  steps: Step[];
  skipped: Replay["skipped"];
  t: Translate;
  onRemove: (index: number) => void;
};

export default function StepList({ steps, skipped, t, onRemove }: Props): JSX.Element {
  if (steps.length === 0) return <p className="stepsEmpty">{t("steps.empty")}</p>;
  return (
    <ol className="steps" aria-label={t("steps.label")}>
      {steps.map((step, index) => {
        const kind = step.type === "fold" ? "fold" : step.shape;
        const name = t(kind === "fold" ? "step.fold" : `tool.${kind}`);
        const idle = skipped.some((skip) => skip.index === index);
        return (
          <li
            key={index}
            className={idle ? "step idle" : "step"}
            title={idle ? t("notice.stepIdle") : undefined}
          >
            <ToolIcon tool={kind} />
            <span className="stepNumber">{index + 1}</span>
            {name}
            <button
              type="button"
              aria-label={t("action.removeStep", { n: index + 1, name })}
              onClick={() => onRemove(index)}
            >
              <CloseIcon />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
