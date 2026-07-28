import { t } from "./l10n";

export type Domain = {
  name: string;
  description: string;
};

const DOMAINS_KEY = "domains";

let pluginName: string;

export function initDomains(name: string) {
  pluginName = name;
}

export async function getDomains(): Promise<Domain[]> {
  try {
    const data = await orca.plugins.getData(pluginName, DOMAINS_KEY);
    if (data) {
      const parsed = JSON.parse(data as string);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fall through
  }
  return [];
}

export async function setDomains(domains: Domain[]): Promise<void> {
  await orca.plugins.setData(pluginName, DOMAINS_KEY, JSON.stringify(domains));
}

export async function addDomain(domain: Domain): Promise<void> {
  const domains = await getDomains();
  if (domains.find((d) => d.name === domain.name)) {
    throw new Error(t("Domain name already exists"));
  }
  domains.push(domain);
  await setDomains(domains);
}

export async function updateDomain(
  oldName: string,
  domain: Domain,
): Promise<void> {
  const domains = await getDomains();
  const idx = domains.findIndex((d) => d.name === oldName);
  if (idx === -1) throw new Error(t("Domain not found"));
  // If name changed, ensure new name doesn't conflict
  if (oldName !== domain.name && domains.find((d) => d.name === domain.name)) {
    throw new Error(t("Domain name already exists"));
  }
  domains[idx] = domain;
  await setDomains(domains);
}

export async function deleteDomain(name: string): Promise<void> {
  const domains = await getDomains();
  const filtered = domains.filter((d) => d.name !== name);
  if (filtered.length === domains.length) {
    throw new Error(t("Domain not found"));
  }
  await setDomains(filtered);
}
