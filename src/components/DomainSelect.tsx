import { useEffect, useMemo, useState } from "react";
import { cls } from "reactutils";
import type { Domain } from "../libs/domains";
import { deleteDomain, getDomains } from "../libs/domains";
import { t } from "../libs/l10n";
import DomainEditor from "./DomainEditor";

import type { SelectOption } from "../orca.d.ts";

const { Select, ContextMenu, MenuText, MenuSeparator, ConfirmBox, Button } =
  orca.components;

type Props = {
  selectedDomain: string;
  onDomainChange: (name: string) => void;
  disabled?: boolean;
};

export default function DomainSelect({
  selectedDomain,
  onDomainChange,
  disabled,
}: Props) {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [showEditor, setShowEditor] = useState(false);
  const [editDomain, setEditDomain] = useState<Domain | undefined>(undefined);

  useEffect(() => {
    loadDomains();
  }, []);

  async function loadDomains() {
    const list = await getDomains();
    setDomains(list);
  }

  function handleSelect(selected: string[]) {
    const val = selected[0];
    if (val === "__create__") {
      setEditDomain(undefined);
      setShowEditor(true);
    } else {
      onDomainChange(val);
    }
  }

  async function handleDelete(domainName: string) {
    try {
      await deleteDomain(domainName);
      await loadDomains();
      if (selectedDomain === domainName) {
        onDomainChange("");
      }
    } catch (e: any) {
      orca.notify("error", e.message);
    }
  }

  async function handleEditorSaved(domain: Domain) {
    await loadDomains();
    onDomainChange(domain.name);
  }

  // Wrap each domain item with a ContextMenu for edit/delete,
  // matching the RepoSwitcher pattern.
  const options = useMemo(() => {
    const items: SelectOption[] = domains.map((d) => ({
      value: d.name,
      label: d.name,
      render: (
        closeMenu: () => void,
        _icon?: string,
        _color?: string,
        label?: string,
        value?: string,
        selected?: boolean,
        onClick?: (e: React.MouseEvent) => void,
      ) => (
        <ContextMenu
          allowBeyondContainer
          placement="horizontal"
          alignment="top"
          useCurrentTarget
          menu={(close: () => void) => (
            <>
              <MenuText
                title={t("Edit")}
                onClick={() => {
                  const found = domains.find((d) => d.name === value);
                  setEditDomain(
                    found ?? { name: value ?? "", description: "" },
                  );
                  setShowEditor(true);
                  close();
                  closeMenu();
                }}
              />
              <ConfirmBox
                text={t(
                  'Are you sure you want to delete the domain "${name}"?',
                  { name: label ?? value ?? "" },
                )}
                onConfirm={(_e: React.UIEvent, closeConfirm: () => void) => {
                  if (value) handleDelete(value);
                  closeConfirm();
                  close();
                  closeMenu();
                }}
              >
                {(openConfirm: (e: React.UIEvent) => void) => (
                  <MenuText
                    title={t("Delete")}
                    dangerous
                    onClick={(e: React.MouseEvent) => openConfirm(e as any)}
                  />
                )}
              </ConfirmBox>
            </>
          )}
        >
          {(openItemMenu, _closeMenu, _menuShown) => (
            <div
              className={cls(
                "gotit-domain-item",
                selected && "gotit-domain-item-selected",
              )}
              onClick={(e) => {
                // Don't open the ContextMenu on click — select the item instead
                if (onClick) onClick(e);
              }}
            >
              {selected && <i className="ti ti-check" />}
              <span className="gotit-domain-item-label">{label}</span>
              <Button
                variant="plain"
                className="gotit-domain-item-btn"
                onClick={(e: React.MouseEvent) => {
                  e.stopPropagation();
                  openItemMenu(e as any);
                }}
              >
                <i className="ti ti-dots-vertical" />
              </Button>
            </div>
          )}
        </ContextMenu>
      ),
    }));

    if (items.length > 0) {
      items.push({ render: () => <MenuSeparator /> });
    }
    items.push({
      value: "__create__",
      label: `+ ${t("New Learning Domain")}`,
    });

    return items;
  }, [domains]);

  return (
    <>
      <Select
        buttonClassName="gotit-domain-select"
        selected={selectedDomain ? [selectedDomain] : []}
        options={options}
        onChange={handleSelect}
        placeholder={t("Select Learning Domain")}
        disabled={disabled}
      />
      {showEditor && (
        <DomainEditor
          domain={editDomain}
          onClose={() => setShowEditor(false)}
          onSaved={handleEditorSaved}
        />
      )}
    </>
  );
}
