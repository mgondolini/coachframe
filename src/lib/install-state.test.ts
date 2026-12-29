import { afterEach, describe, expect, it } from "vitest";

import {
  type BrowserEnv,
  countVisit,
  detectBrowser,
  detectPlatform,
  deviceParts,
  isInstalled,
  isSnoozeOver,
  readSnooze,
  snooze,
  VISITS_KEY,
} from "./install-state";

const UA = {
  iphoneSafari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  iphoneChrome:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/124.0.6367.88 Mobile/15E148 Safari/604.1",
  ipadDesktop:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  androidChrome:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
  androidSamsung:
    "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/24.0 Chrome/117.0.0.0 Mobile Safari/537.36",
  windowsChrome:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  windowsEdge:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 Edg/124.0.0.0",
  macFirefox: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14.4; rv:125.0) Gecko/20100101 Firefox/125.0",
};

function env(userAgent: string, extra: Partial<BrowserEnv> = {}): BrowserEnv {
  return {
    userAgent,
    platform: "",
    maxTouchPoints: 0,
    standaloneDisplay: false,
    navigatorStandalone: false,
    ...extra,
  };
}

describe("piattaforma e browser", () => {
  it("riconosce iPhone, anche con Chrome, e l'iPad che si presenta come Mac", () => {
    expect(detectPlatform(env(UA.iphoneSafari))).toBe("ios");
    expect(detectPlatform(env(UA.iphoneChrome))).toBe("ios");
    expect(detectPlatform(env(UA.ipadDesktop, { platform: "MacIntel", maxTouchPoints: 5 }))).toBe(
      "ios",
    );
    expect(detectPlatform(env(UA.ipadDesktop, { platform: "MacIntel" }))).toBe("desktop");
  });

  it("su iPhone solo Safari vero conta come Safari", () => {
    expect(detectBrowser(env(UA.iphoneSafari))).toBe("safari");
    expect(detectBrowser(env(UA.iphoneChrome))).toBe("other");
  });

  it("Android e computer: Chrome ed Edge sì, Samsung Internet e Firefox no", () => {
    expect(detectPlatform(env(UA.androidChrome))).toBe("android");
    expect(detectBrowser(env(UA.androidChrome))).toBe("chrome");
    expect(detectBrowser(env(UA.androidSamsung))).toBe("other");
    expect(detectPlatform(env(UA.windowsChrome))).toBe("desktop");
    expect(detectBrowser(env(UA.windowsEdge))).toBe("chrome");
    expect(detectBrowser(env(UA.macFirefox))).toBe("other");
  });

  it("installata con display-mode standalone o navigator.standalone", () => {
    expect(isInstalled(env(UA.androidChrome))).toBe(false);
    expect(isInstalled(env(UA.androidChrome, { standaloneDisplay: true }))).toBe(true);
    expect(isInstalled(env(UA.iphoneSafari, { navigatorStandalone: true }))).toBe(true);
  });

  it("nome leggibile del dispositivo", () => {
    expect(deviceParts(env(UA.iphoneSafari))).toEqual({ device: "iPhone" });
    expect(deviceParts(env(UA.ipadDesktop, { platform: "MacIntel", maxTouchPoints: 5 }))).toEqual({
      device: "iPad",
    });
    expect(deviceParts(env(UA.windowsChrome))).toEqual({ browser: "Chrome", system: "Windows" });
    expect(deviceParts(env(UA.windowsEdge))).toEqual({ browser: "Edge", system: "Windows" });
    expect(deviceParts(env(UA.androidChrome))).toEqual({ browser: "Chrome", system: "Android" });
  });
});

describe("banner nascosti e visite", () => {
  afterEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("Non ora nasconde per i giorni indicati e conta i rifiuti", () => {
    const now = Date.UTC(2026, 11, 29);
    expect(isSnoozeOver(readSnooze("prova"), now, 3)).toBe(true);
    snooze("prova", 14, now);
    expect(isSnoozeOver(readSnooze("prova"), now + 13 * 86_400_000, 3)).toBe(false);
    expect(isSnoozeOver(readSnooze("prova"), now + 14 * 86_400_000, 3)).toBe(true);
    snooze("prova", 14, now);
    snooze("prova", 14, now);
    // Dopo il terzo rifiuto non torna più da solo.
    expect(isSnoozeOver(readSnooze("prova"), now + 100 * 86_400_000, 3)).toBe(false);
  });

  it("una visita per sessione del browser", () => {
    expect(countVisit()).toBe(1);
    expect(countVisit()).toBe(1);
    window.sessionStorage.clear();
    expect(countVisit()).toBe(2);
    expect(window.localStorage.getItem(VISITS_KEY)).toBe("2");
  });
});
