/**
 * App installabile (NF-02, A-16, A-17). Manifest e icone non leggono le variabili CSS:
 * questi valori sono gli stessi di --color-bg, --color-brand, --color-on-brand e
 * --color-cta in src/app/globals.css. Se cambiano i colori del tema, vanno cambiati anche qui.
 */
export const PWA_COLORS = {
  background: "#FAF8F4",
  theme: "#0F2D2B",
  onTheme: "#FFFFFF",
  accent: "#B6E21E",
  logoBackground: "#FFFFFF",
} as const;

/** Icone generate da /icona/<variante>: dimensione in pixel. */
export const PWA_ICONS = {
  "192": 192,
  "512": 512,
  maskable: 512,
  apple: 180,
} as const;
export type PwaIconVariant = keyof typeof PWA_ICONS;

export function isPwaIconVariant(value: string): value is PwaIconVariant {
  return Object.hasOwn(PWA_ICONS, value);
}

/** Indirizzo dell'icona con una versione: cambia quando cambia il logo. */
export function pwaIconUrl(variant: PwaIconVariant, version: string): string {
  return `/icona/${variant}?v=${encodeURIComponent(version)}`;
}
