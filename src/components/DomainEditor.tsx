import { useEffect, useRef, useState } from "react";
import type { Domain } from "../libs/domains";
import { addDomain, updateDomain } from "../libs/domains";
import { t } from "../libs/l10n";

const { ModalOverlay, Button } = orca.components;
const CompositionInput = orca.components.CompositionInput;
const CompositionTextArea = orca.components.CompositionTextArea;

type Props = {
  domain?: Domain; // undefined = creating new
  onClose: () => void;
  onSaved: (domain: Domain) => void;
};

export default function DomainEditor({ domain, onClose, onSaved }: Props) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setTimeout(() => nameRef.current?.focus(), 100);
  }, []);

  const handleSave = async () => {
    const name = nameRef.current?.value.trim() ?? "";
    if (!name) {
      setError(t("Please enter a domain name"));
      return;
    }
    setSaving(true);
    setError("");
    try {
      const newDomain: Domain = {
        name,
        description: descriptionRef.current?.value.trim() ?? "",
      };
      if (domain) {
        await updateDomain(domain.name, newDomain);
      } else {
        await addDomain(newDomain);
      }
      onSaved(newDomain);
      onClose();
    } catch (e: any) {
      setError(e.message || t("Save failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalOverlay visible={true} canClose={!saving} onClose={onClose}>
      <div className="gotit-domain-editor">
        <h3 className="gotit-domain-editor-title">
          {domain ? t("Edit Learning Domain") : t("New Learning Domain")}
        </h3>
        {error && <div className="gotit-domain-editor-error">{error}</div>}
        <div className="gotit-domain-editor-field">
          <label>{t("Domain Name")}</label>
          <CompositionInput
            ref={nameRef}
            className="gotit-input"
            defaultValue={domain?.name ?? ""}
            placeholder={t("Enter domain name")}
            onKeyDown={(e: React.KeyboardEvent) => {
              if (e.key === "Enter" && !saving) handleSave();
            }}
          />
        </div>
        <div className="gotit-domain-editor-field">
          <label>{t("Domain Description")}</label>
          <CompositionTextArea
            ref={descriptionRef}
            className="gotit-textarea"
            defaultValue={domain?.description ?? ""}
            placeholder={t("Enter domain description for AI generation")}
            rows={4}
          />
        </div>
        <div className="gotit-domain-editor-actions">
          <Button variant="outline" onClick={() => !saving && onClose()}>
            {t("Cancel")}
          </Button>
          <Button variant="solid" onClick={handleSave}>
            {saving ? t("Saving...") : t("Save")}
          </Button>
        </div>
      </div>
    </ModalOverlay>
  );
}
