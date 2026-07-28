import { t } from "../libs/l10n";
import DomainSelect from "./DomainSelect";

const { Button, Segmented } = orca.components;

type Props = {
  domain: string;
  scope: "random" | "review";
  onDomainChange: (name: string) => void;
  onScopeChange: (scope: "random" | "review") => void;
  onStart: () => void;
  loading?: boolean;
};

export default function QuizSetup({
  domain,
  scope,
  onDomainChange,
  onScopeChange,
  onStart,
  loading,
}: Props) {
  const canStart = domain && !loading;

  return (
    <div className="gotit-setup">
      <div className="gotit-setup-header">
        <DomainSelect selectedDomain={domain} onDomainChange={onDomainChange} />
        <Segmented
          className="gotit-setup-type"
          selected={scope}
          options={[
            { value: "random", label: t("Random Test") },
            { value: "review", label: t("Random Review") },
          ]}
          onChange={(val) => onScopeChange(val as "random" | "review")}
        />
      </div>
      <div className="gotit-setup-description">
        {scope === "random"
          ? t(
              "AI will generate brand new questions based on the domain description.",
            )
          : t(
              "Randomly selects questions from past questions in this domain for review.",
            )}
      </div>
      <div className="gotit-setup-actions">
        <Button
          variant="solid"
          onClick={() => canStart && onStart()}
          disabled={loading}
        >
          {loading ? t("Generating questions...") : t("Start Quiz")}
        </Button>
      </div>
    </div>
  );
}
