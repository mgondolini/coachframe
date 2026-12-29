import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { listenForInstallPrompt } from "@/lib/install-state";

import { useInstallState } from "./use-install-state";

/** Simula user agent, display-mode e permesso delle notifiche. */
function simulate(options: { userAgent: string; standalone?: boolean; permission?: string }) {
  vi.spyOn(window.navigator, "userAgent", "get").mockReturnValue(options.userAgent);
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(display-mode: standalone)" && options.standalone === true,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  vi.stubGlobal("Notification", { permission: options.permission ?? "default" });
}

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const ANDROID =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";

describe("useInstallState", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("iPhone con Safari dal browser: non installata", () => {
    simulate({ userAgent: IPHONE });
    const { result } = renderHook(() => useInstallState());
    expect(result.current).toMatchObject({
      ready: true,
      installed: false,
      platform: "ios",
      browser: "safari",
      canPrompt: false,
      permission: "default",
    });
  });

  it("app aperta dalla schermata Home: installata, con il permesso letto dal browser", () => {
    simulate({ userAgent: IPHONE, standalone: true, permission: "denied" });
    const { result } = renderHook(() => useInstallState());
    expect(result.current.installed).toBe(true);
    expect(result.current.permission).toBe("denied");
  });

  it("Android: canPrompt quando arriva la richiesta di installazione", () => {
    simulate({ userAgent: ANDROID });
    listenForInstallPrompt();
    const { result } = renderHook(() => useInstallState());
    expect(result.current.platform).toBe("android");
    expect(result.current.canPrompt).toBe(false);
    act(() => {
      const event = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(event, { prompt: vi.fn(async () => undefined) });
      window.dispatchEvent(event);
    });
    expect(result.current.canPrompt).toBe(true);
  });
});
