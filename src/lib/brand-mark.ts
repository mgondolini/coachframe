/**
 * Marchio WellUp: le due foglie. Gli stessi tracciati sono in public/brand/*.svg (logo per
 * sfondo chiaro e scuro, icone e immagine delle email, generate con npm run brand:build).
 */
export const LEAF_LEFT = "M16 29C6.5 27 2.5 17 5 5c9 2 13.5 12 11 24Z";
export const LEAF_RIGHT = "M16 29c9.5-2 13.5-12 11-24-9 2-13.5 12-11 24Z";

/**
 * Icona senza logo caricato (NF-02): foglie bianca e lime su verde foresta, con margine.
 * I valori sono quelli di --color-brand, --color-on-brand e --color-cta in globals.css.
 */
export function leafIconSvg(colors: { background: string; leaf: string; accent: string }) {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-8 -8 48 48">`,
    `<rect x="-8" y="-8" width="48" height="48" fill="${colors.background}"/>`,
    `<path d="${LEAF_LEFT}" fill="${colors.leaf}"/>`,
    `<path d="${LEAF_RIGHT}" fill="${colors.accent}"/>`,
    `</svg>`,
  ].join("");
}
