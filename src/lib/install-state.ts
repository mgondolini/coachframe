/**
 * Installazione dell'app e notifiche (NF-02, NT-02): cosa sa fare questo dispositivo.
 * Funzioni pure sui dati del browser, così si provano con user agent simulati. Niente si
 * salva sul server: solo il nome leggibile del dispositivo, quando si attivano le push.
 */

export type InstallPlatform = "ios" | "android" | "desktop" | "other";
export type InstallBrowser = "safari" | "chrome" | "other";
export type PushPermission = "default" | "granted" | "denied";

/** Dati del browser usati per capire piattaforma, browser e installazione. */
export type BrowserEnv = {
  userAgent: string;
  /** navigator.platform: iPad con iPadOS 13+ si presenta come "MacIntel". */
  platform: string;
  maxTouchPoints: number;
  /** matchMedia("(display-mode: standalone)"). */
  standaloneDisplay: boolean;
  /** navigator.standalone di Safari su iPhone. */
  navigatorStandalone: boolean;
};

const IOS = /iPhone|iPad|iPod/;

function isIpadDesktopMode(env: BrowserEnv): boolean {
  return env.platform === "MacIntel" && env.maxTouchPoints > 1;
}

export function detectPlatform(env: BrowserEnv): InstallPlatform {
  if (IOS.test(env.userAgent) || isIpadDesktopMode(env)) return "ios";
  if (/Android/i.test(env.userAgent)) return "android";
  if (/Windows|Macintosh|Mac OS X|CrOS|Linux|X11/.test(env.userAgent)) return "desktop";
  return "other";
}

/**
 * Safari vero su iPhone (gli altri browser su iPhone si chiamano CriOS, FxiOS, EdgiOS…);
 * Chrome o Edge altrove: sono quelli che installano l'app con un pulsante.
 */
export function detectBrowser(env: BrowserEnv): InstallBrowser {
  const ua = env.userAgent;
  if (detectPlatform(env) === "ios") {
    return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo|Instagram|FBAN|FBAV/.test(ua)
      ? "other"
      : /Safari/.test(ua)
        ? "safari"
        : "other";
  }
  if (/SamsungBrowser|OPR\/|Firefox|FxiOS/.test(ua)) return "other";
  if (/Edg\/|EdgA\//.test(ua) || /Chrome\//.test(ua)) return "chrome";
  if (/Safari/.test(ua)) return "safari";
  return "other";
}

export function isInstalled(env: BrowserEnv): boolean {
  return env.standaloneDisplay || env.navigatorStandalone;
}

/** Parti del nome del dispositivo: "iPhone", oppure browser e sistema ("Chrome", "Windows"). */
export type DeviceParts = { device: string } | { browser: string; system: string };

export function deviceParts(env: BrowserEnv): DeviceParts {
  const ua = env.userAgent;
  if (/iPad/.test(ua) || isIpadDesktopMode(env)) return { device: "iPad" };
  if (/iPhone|iPod/.test(ua)) return { device: "iPhone" };
  const browser = /Edg\/|EdgA\//.test(ua)
    ? "Edge"
    : /SamsungBrowser/.test(ua)
      ? "Samsung Internet"
      : /OPR\//.test(ua)
        ? "Opera"
        : /Firefox/.test(ua)
          ? "Firefox"
          : /Chrome\//.test(ua)
            ? "Chrome"
            : /Safari/.test(ua)
              ? "Safari"
              : "Browser";
  const system = /Android/.test(ua)
    ? "Android"
    : /Windows/.test(ua)
      ? "Windows"
      : /Macintosh|Mac OS X/.test(ua)
        ? "Mac"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Linux/.test(ua)
            ? "Linux"
            : "";
  return system ? { browser, system } : { device: browser };
}

/** Dati del browser corrente; null fuori dal browser. */
export function readBrowserEnv(): BrowserEnv | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  return {
    userAgent: navigator.userAgent,
    platform: navigator.platform ?? "",
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
    standaloneDisplay:
      typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches,
    navigatorStandalone: (navigator as Navigator & { standalone?: boolean }).standalone === true,
  };
}

export function isPushSupportedHere(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function readPermission(): PushPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "default";
  const permission = Notification.permission;
  return permission === "granted" || permission === "denied" ? permission : "default";
}

// ---------------------------------------------------------------------------
// Richiesta di installazione di Chrome e Android (beforeinstallprompt), salvata per tutta
// l'app: il banner e la pagina Installa usano la stessa.
// ---------------------------------------------------------------------------

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: InstallPromptEvent | null = null;
let justInstalled = false;
const listeners = new Set<() => void>();
let listening = false;

function emit() {
  for (const listener of listeners) listener();
}

/** Da chiamare una volta, il prima possibile: Chrome manda l'evento una volta sola. */
export function listenForInstallPrompt(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    justInstalled = true;
    emit();
  });
}

export function getInstallPrompt(): InstallPromptEvent | null {
  return deferredPrompt;
}

export function wasJustInstalled(): boolean {
  return justInstalled;
}

/** Apre la richiesta di sistema; vero se la persona ha accettato. */
export async function promptInstall(): Promise<boolean> {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  emit();
  await event.prompt();
  const choice = await event.userChoice?.catch(() => null);
  return choice?.outcome === "accepted";
}

/** Avvisa quando cambiano richiesta di installazione, display-mode o permesso. */
export function subscribeInstallState(listener: () => void): () => void {
  listeners.add(listener);
  const media =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(display-mode: standalone)")
      : null;
  media?.addEventListener?.("change", listener);
  let status: PermissionStatus | null = null;
  const onPermission = () => listener();
  if (typeof navigator !== "undefined" && navigator.permissions?.query) {
    navigator.permissions
      .query({ name: "notifications" as PermissionName })
      .then((result) => {
        status = result;
        result.addEventListener("change", onPermission);
      })
      .catch(() => undefined);
  }
  return () => {
    listeners.delete(listener);
    media?.removeEventListener?.("change", listener);
    status?.removeEventListener("change", onPermission);
  };
}

/** Avvisa a mano chi usa lo stato, per esempio dopo aver chiesto il permesso. */
export function notifyInstallStateChange(): void {
  emit();
}

// ---------------------------------------------------------------------------
// Banner nascosti per un po' (localStorage, solo su questo dispositivo).
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;

export type Snooze = { until: number; count: number };

export function readSnooze(key: string): Snooze {
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "null") as Partial<Snooze> | null;
    return {
      until: typeof value?.until === "number" ? value.until : 0,
      count: typeof value?.count === "number" ? value.count : 0,
    };
  } catch {
    return { until: 0, count: 0 };
  }
}

/** Nasconde il banner per `days` giorni e conta i rifiuti. */
export function snooze(key: string, days: number, now = Date.now()): Snooze {
  const next = { until: now + days * DAY_MS, count: readSnooze(key).count + 1 };
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Senza localStorage il banner torna alla prossima visita: va bene lo stesso.
  }
  return next;
}

/** Vero se il banner può comparire: non nascosto e, con maxRefusals, non rifiutato troppe volte. */
export function isSnoozeOver(value: Snooze, now = Date.now(), maxRefusals = Infinity): boolean {
  return value.count < maxRefusals && value.until <= now;
}

/**
 * Visite all'app su questo dispositivo: una per sessione del browser. Il banner delle
 * notifiche aspetta la seconda, così non compare al primo accesso.
 */
export function countVisit(): number {
  try {
    const visits = Number(window.localStorage.getItem(VISITS_KEY)) || 0;
    if (window.sessionStorage.getItem(VISITS_KEY)) return visits;
    window.sessionStorage.setItem(VISITS_KEY, "1");
    window.localStorage.setItem(VISITS_KEY, String(visits + 1));
    return visits + 1;
  } catch {
    return 0;
  }
}

export const VISITS_KEY = "app-visits";
export const INSTALL_BANNER_KEY = "install-banner";
export const PUSH_BANNER_KEY = "push-banner";
