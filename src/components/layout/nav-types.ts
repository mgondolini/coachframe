import type { ReactNode } from "react";

/** Voce di menu. L'icona è già un elemento (es. <Users />) così passa dai Server ai Client Component. */
export type NavItem = {
  href: string;
  label: string;
  icon: ReactNode;
};
