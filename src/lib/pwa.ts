/**
 * App installabile (NF-02, A-16, A-17). Manifest e icone non leggono le variabili CSS:
 * questi valori sono gli stessi di --feed-lavender, --feed-violet e --feed-white in
 * src/app/globals.css. Se cambiano i colori del design system, vanno cambiati anche qui.
 */
export const PWA_COLORS = {
  background: "#F6F2FF",
  theme: "#5B21B6",
  onTheme: "#FFFFFF",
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

/** Iniziale del nome per l'icona senza logo: la prima lettera o cifra, maiuscola. */
export function appInitial(appName: string): string {
  const match = appName.trim().match(/[\p{L}\p{N}]/u);
  return (match?.[0] ?? "?").toLocaleUpperCase("it");
}

/** Indirizzo dell'icona con una versione: cambia quando cambiano nome o logo. */
export function pwaIconUrl(variant: PwaIconVariant, version: string): string {
  return `/icona/${variant}?v=${encodeURIComponent(version)}`;
}
