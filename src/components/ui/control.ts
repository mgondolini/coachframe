/**
 * Misure dei controlli del design system: pulsanti, campi e selezioni. Tre misure, alte di
 * più su smartphone e tablet che su desktop (da lg). Il pulsante con sola icona è quadrato e
 * alto quanto il campo della stessa misura; tutti hanno lo stesso raggio, così sulla stessa
 * riga combaciano.
 */
export const CONTROL_SIZES = ["sm", "default", "lg"] as const;
export type ControlSize = (typeof CONTROL_SIZES)[number];

/** Altezza: 40/36 px, 48/44 px (la misura normale), 52/48 px. */
export const CONTROL_HEIGHT: Record<ControlSize, string> = {
  sm: "h-10 lg:h-9",
  default: "h-12 lg:h-11",
  lg: "h-13 lg:h-12",
};

/** Altezza minima, per i campi che crescono con il testo. */
export const CONTROL_MIN_HEIGHT: Record<ControlSize, string> = {
  sm: "min-h-10 lg:min-h-9",
  default: "min-h-12 lg:min-h-11",
  lg: "min-h-13 lg:min-h-12",
};

/** Pulsante con sola icona: quadrato della stessa altezza. */
export const CONTROL_SQUARE: Record<ControlSize, string> = {
  sm: "size-10 lg:size-9",
  default: "size-12 lg:size-11",
  lg: "size-13 lg:size-12",
};

/** Raggio comune di pulsanti e campi (14 px, --radius-lg). */
export const CONTROL_RADIUS = "rounded-lg";

/** Area cliccabile di almeno 44 px intorno ai controlli piccoli. */
export const CONTROL_HIT_AREA =
  "relative before:absolute before:top-1/2 before:left-1/2 before:h-11 before:w-[max(100%,2.75rem)] before:-translate-1/2";
