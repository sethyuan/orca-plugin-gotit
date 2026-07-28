import { useEffect, useRef } from "react";
import Prism from "prismjs";
import { t } from "../libs/l10n";
import { renderMarkdown } from "../libs/markdown";
import DomainInfoBar from "./DomainInfoBar";

const { Button, Tooltip } = orca.components;

type Props = {
  evaluation: string;
  domain?: string;
  scope?: "random" | "review";
  onReEvaluate?: () => void;
};

export default function EvaluationView({ evaluation, domain, scope, onReEvaluate }: Props) {
  const html = renderMarkdown(evaluation);
  const contentRef = useRef<HTMLDivElement>(null);

  // Auto-scroll as content streams in
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [evaluation]);

  // Apply Prism syntax highlighting after content is rendered
  useEffect(() => {
    if (contentRef.current && evaluation) {
      Prism.highlightAllUnder(contentRef.current);
    }
  }, [evaluation]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(evaluation);
      orca.notify("success", t("Copied"));
    } catch {
      orca.notify("error", t("Failed to copy"));
    }
  };

  return (
    <div className="gotit-evaluation">
      {domain && scope && (
        <DomainInfoBar domain={domain} scope={scope} marginBottom />
      )}
      <div className="gotit-evaluation-toolbar">
        <Tooltip text={t("Copy")}>
          <Button variant="plain" onClick={handleCopy}>
            <i className="ti ti-copy" />
          </Button>
        </Tooltip>
        {onReEvaluate && (
          <Tooltip text={t("Re-evaluate")}>
            <Button variant="plain" onClick={onReEvaluate}>
              <i className="ti ti-refresh" />
            </Button>
          </Tooltip>
        )}
      </div>
      <div
        ref={contentRef}
        className="gotit-evaluation-content"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
