import { useMemo } from "react";
import { cls } from "reactutils";
import type { Question } from "../libs/ai";
import { t } from "../libs/l10n";
import { renderMarkdown } from "../libs/markdown";

const { Checkbox, CompositionTextArea } = orca.components;

type Props = {
  groupId: string | number;
  question: Question;
  index: number;
  value: string | string[] | number | number[] | undefined;
  onChange: (value: string | string[] | number | number[]) => void;
  error?: boolean;
};

export default function QuestionCard({
  groupId,
  question,
  index,
  value,
  onChange,
  error,
}: Props) {
  const html = useMemo(() => renderMarkdown(question.text), [question.text]);

  const optionHtmls = useMemo(
    () => (question.options ?? []).map((o) => renderMarkdown(o)),
    [question.options],
  );

  if (question.type === "text") {
    return (
      <div className={cls("gotit-question", error && "gotit-question-error")}>
        <div className="gotit-question-text">
          <div className="gotit-question-number">{index + 1}.</div>
          <div dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        <CompositionTextArea
          className="gotit-text-input"
          value={(value as string) || ""}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
            onChange(e.target.value)
          }
          rows={3}
        />
        {error && (
          <div className="gotit-error-hint">
            {t("Please answer this question")}
          </div>
        )}
      </div>
    );
  }

  const isMulti = question.type === "multi";
  const selected = (value as number[]) || [];

  const handleToggle = (optionIndex: number) => {
    if (isMulti) {
      const set = new Set(selected);
      if (set.has(optionIndex)) {
        set.delete(optionIndex);
      } else {
        set.add(optionIndex);
      }
      onChange(Array.from(set));
    } else {
      onChange(optionIndex);
    }
  };

  return (
    <div className={cls("gotit-question", error && "gotit-question-error")}>
      <div className="gotit-question-text">
        <div className="gotit-question-number">{index + 1}.</div>
        <div dangerouslySetInnerHTML={{ __html: html }} />
      </div>
      <div className="gotit-options">
        {(question.options ?? []).map((option, oi) => {
          const checked = isMulti
            ? selected.includes(oi)
            : value === oi;
          const optId = `gotit-q-${groupId}-${index}-${oi}`;
          return (
            <div key={oi} className="gotit-option-row">
              {isMulti ? (
                <Checkbox
                  checked={checked}
                  onChange={() => handleToggle(oi)}
                  className="gotit-option-input"
                />
              ) : (
                <input
                  type="radio"
                  id={optId}
                  name={`gotit-q-${groupId}-${index}`}
                  checked={checked}
                  onChange={() => handleToggle(oi)}
                  className="gotit-option-input"
                />
              )}
              <label
                htmlFor={isMulti ? undefined : optId}
                className={`gotit-option ${checked ? "gotit-option-selected" : ""}`}
                onClick={isMulti ? () => handleToggle(oi) : undefined}
                dangerouslySetInnerHTML={{ __html: optionHtmls[oi] }}
              />
            </div>
          );
        })}
      </div>
      {error && (
        <div className="gotit-error-hint">
          {t("Please answer this question")}
        </div>
      )}
    </div>
  );
}
