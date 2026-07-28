import { cls } from "reactutils";
import { t } from "../libs/l10n";

type Props = {
  domain: string;
  scope: "random" | "review";
  marginBottom?: boolean;
};

export default function DomainInfoBar({
  domain,
  scope,
  marginBottom = false,
}: Props) {
  return (
    <div className={cls("gotit-info-bar", marginBottom && "gotit-info-bar--mb")}>
      <span className="gotit-info-bar-item">
        <i className="ti ti-book" /> {domain}
      </span>
      <span className="gotit-info-bar-sep" />
      <span className="gotit-info-bar-item">
        <i className="ti ti-arrows-shuffle" />{" "}
        {scope === "random" ? t("Random Test") : t("Random Review")}
      </span>
    </div>
  );
}
