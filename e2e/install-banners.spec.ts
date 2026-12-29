import { type Browser, expect, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

// Installa l'app e notifiche (NF-02, NT-02): su iPhone dal browser si propone solo
// l'installazione; il banner delle notifiche compare solo nell'app installata.

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";

/**
 * Un iPhone simulato. standalone: l'app è aperta dalla schermata Home. Le visite partono da
 * 5, così il banner delle notifiche non aspetta la seconda; il permesso è ancora da chiedere
 * (Chromium senza finestra lo darebbe per negato).
 */
async function iphone(browser: Browser, options: { standalone: boolean }) {
  const context = await browser.newContext({
    userAgent: IPHONE,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await context.addInitScript((standalone) => {
    if (!localStorage.getItem("app-visits")) localStorage.setItem("app-visits", "5");
    Object.defineProperty(Notification, "permission", { get: () => "default" });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (query: string) =>
      query === "(display-mode: standalone)"
        ? ({ ...original(query), matches: standalone, media: query } as MediaQueryList)
        : original(query);
    Object.defineProperty(navigator, "standalone", { get: () => standalone });
  }, options.standalone);
  const page = await context.newPage();
  await login(page, E2E_USERS.poster.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  return { context, page };
}

test("dal browser dell'iPhone: banner Installa, mai quello delle notifiche; Non ora lo nasconde", async ({
  browser,
}) => {
  const { context, page } = await iphone(browser, { standalone: false });
  const install = page.getByRole("region", { name: /^Installa .+ sul telefono$/ });
  await expect(install).toBeVisible();
  await expect(install.getByRole("link", { name: "Mostrami come" })).toHaveAttribute(
    "href",
    "/app/installa",
  );
  await expect(page.getByRole("region", { name: "Attiva le notifiche" })).toHaveCount(0);

  await install.getByRole("button", { name: "Non ora" }).click();
  await expect(install).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Bacheca" })).toBeVisible();
  await expect(page.getByRole("region", { name: /^Installa .+ sul telefono$/ })).toHaveCount(0);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("install-banner")!));
  expect(stored.count).toBe(1);
  expect(stored.until - Date.now()).toBeGreaterThan(13 * 86_400_000);
  await context.close();
});

test("nell'app installata: niente banner Installa, il banner notifiche sì; Più tardi lo nasconde", async ({
  browser,
}) => {
  const { context, page } = await iphone(browser, { standalone: true });
  const push = page.getByRole("region", { name: "Attiva le notifiche" });
  await expect(push).toBeVisible();
  await expect(push.getByText(/Mai il testo dei messaggi\.$/)).toBeVisible();
  await expect(page.getByRole("region", { name: /^Installa .+ sul telefono$/ })).toHaveCount(0);

  await push.getByRole("button", { name: "Più tardi" }).click();
  await expect(push).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Bacheca" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Attiva le notifiche" })).toHaveCount(0);
  await context.close();
});

test("la guida si apre sul telefono in uso e, con l'app installata, lo dice", async ({
  browser,
}) => {
  const browserContext = await iphone(browser, { standalone: false });
  const page = browserContext.page;
  await page.goto("/app/installa");
  await expect(page.getByRole("tab", { name: "iPhone" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "Tocca Condividi" })).toBeVisible();
  // Da Safari non serve l'avviso "Apri con Safari".
  await expect(page.getByRole("button", { name: "Copia il link" })).toHaveCount(0);
  await page.getByRole("tab", { name: "Android" }).click();
  await expect(page.getByRole("heading", { name: "Apri il menu di Chrome" })).toBeVisible();
  await browserContext.context.close();

  const installed = await iphone(browser, { standalone: true });
  await installed.page.goto("/app/installa");
  await expect(
    installed.page.getByRole("heading", { name: /^.+ è già sul tuo telefono$/ }),
  ).toBeVisible();
  await expect(installed.page.getByRole("link", { name: "Vai alle notifiche" })).toHaveAttribute(
    "href",
    "/app/profilo#sezione-notifiche",
  );
  await installed.context.close();
});

test("staff su computer: banner notifiche in Clienti, con il testo per il team; Più tardi lo nasconde", async ({
  browser,
}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    if (!localStorage.getItem("app-visits")) localStorage.setItem("app-visits", "5");
    Object.defineProperty(Notification, "permission", { get: () => "default" });
  });
  const page = await context.newPage();
  await login(page, E2E_USERS.admin.email);
  await expect(page).toHaveURL(/\/admin\/clienti$/);
  const push = page.getByRole("region", { name: "Attiva le notifiche" });
  await expect(push).toBeVisible();
  await expect(push.getByText(/quando arriva una segnalazione/)).toBeVisible();

  await push.getByRole("button", { name: "Più tardi" }).click();
  await expect(push).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Clienti" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Attiva le notifiche" })).toHaveCount(0);
  await context.close();
});
