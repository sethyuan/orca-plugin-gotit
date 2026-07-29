import { useCallback, useState } from "react";
import type { AnswerValue, Question } from "../libs/ai";
import { t } from "../libs/l10n";
import DomainInfoBar from "./DomainInfoBar";
import QuestionCard from "./QuestionCard";

const { Button } = orca.components;

type Props = {
  rndId: string;
  questions: Question[];
  answers: Record<string, AnswerValue>;
  domain: string;
  scope: "random" | "review";
  onAnswerChange: (index: number, value: AnswerValue) => void;
  onSubmit: () => void;
  submitting?: boolean;
};

export default function QuizView({
  rndId,
  questions,
  answers,
  domain,
  scope,
  onAnswerChange,
  onSubmit,
  submitting,
}: Props) {
  const [errors, setErrors] = useState<Record<number, boolean>>({});

  const handleSubmit = useCallback(() => {
    const newErrors: Record<number, boolean> = {};
    let hasError = false;
    questions.forEach((q, i) => {
      const ans = answers[q.id];
      if (q.type === "text") {
        if (!ans || (ans as string).trim() === "") {
          newErrors[i] = true;
          hasError = true;
        }
      } else if (q.type === "single") {
        if (ans === undefined || ans === null || (typeof ans === 'number' && ans < 0)) {
          newErrors[i] = true;
          hasError = true;
        }
      } else {
        // multi
        if (!Array.isArray(ans) || (ans as any[]).length === 0) {
          newErrors[i] = true;
          hasError = true;
        }
      }
    });
    setErrors(newErrors);
    if (!hasError) {
      onSubmit();
    }
  }, [questions, answers, onSubmit]);

  return (
    <div className="gotit-quiz">
      <DomainInfoBar domain={domain} scope={scope} />
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          groupId={rndId}
          question={q}
          index={i}
          value={answers[q.id]}
          onChange={(value) => onAnswerChange(i, value)}
          error={errors[i]}
        />
      ))}
      <div className="gotit-quiz-actions">
        <Button variant="solid" onClick={() => !submitting && handleSubmit()}>
          {submitting ? t("Submitting...") : t("Submit Answers")}
        </Button>
      </div>
    </div>
  );
}
