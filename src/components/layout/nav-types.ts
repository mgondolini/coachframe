import type { ReactNode } from "react";
import type { Messages } from "next-intl";

/** Voce di menu. L'icona è già un elemento (es. <Users />) così passa dai Server ai Client Component. */
export type NavItem = {
  href: string;
  /** Etichetta già tradotta. */
  label: string;
  icon: ReactNode;
  /** Attiva solo sul percorso esatto: per la Home di un'area, che è prefisso di tutto. */
  exact?: boolean;
};

/** Voce di menu dell'app: l'etichetta è una chiave di nav.items. */
export type NavEntry = Omit<NavItem, "label"> & { labelKey: keyof Messages["nav"]["items"] };
