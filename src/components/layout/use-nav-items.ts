import { useTranslations } from "next-intl";

import type { NavEntry, NavItem } from "./nav-types";

/** Voci di menu con l'etichetta tradotta. */
export function useNavItems(entries: NavEntry[]): NavItem[] {
  const t = useTranslations("nav.items");
  return entries.map(({ labelKey, ...entry }) => ({ ...entry, label: t(labelKey) }));
}
