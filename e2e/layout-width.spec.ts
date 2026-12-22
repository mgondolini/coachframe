import { type Browser, expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

/** Riquadro del contenuto della pagina: <main> meno i suoi margini interni. */
async function contentBox(page: Page) {
  return page.locator("main#contenuto").evaluate((main) => {
    const rect = main.getBoundingClientRect();
    const style = getComputedStyle(main);
    return {
      left: rect.left + parseFloat(style.paddingLeft),
      right: rect.right - parseFloat(style.paddingRight),
      top: rect.top + parseFloat(style.paddingTop),
    };
  });
}

/** Menu laterale: larghezza e misure della voce attiva. */
async function sidebar(page: Page) {
  const aside = page.locator("aside").first();
  const active = aside.locator('a[aria-current="page"]').first();
  const [box, item, icon] = await Promise.all([
    aside.boundingBox(),
    active.boundingBox(),
    active.locator("svg").first().boundingBox(),
  ]);
  const style = await active.evaluate((link) => {
    const css = getComputedStyle(link);
    return { background: css.backgroundColor, color: css.color, radius: css.borderRadius };
  });
  return { width: box?.width, itemHeight: item?.height, icon: icon?.width, ...style };
}

async function openAs(browser: Browser, email: string, path: string, home: RegExp) {
  const page = await browser.newPage();
  return {
    page,
    ready: (async () => {
      await login(page, email);
      await expect(page).toHaveURL(home);
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: "Video" })).toBeVisible();
    })(),
  };
}

for (const viewport of [
  { width: 1920, height: 1080 },
  { width: 1440, height: 900 },
]) {
  test(`su desktop ${viewport.width}×${viewport.height} area cliente e admin hanno lo stesso contenitore`, async ({
    browser,
  }) => {
    const client = await openAs(browser, E2E_USERS.learner.email, "/app/video", /\/app\/bacheca$/);
    const admin = await openAs(browser, E2E_USERS.admin.email, "/admin/video", /\/admin\/clienti$/);
    await Promise.all([client.ready, admin.ready]);
    await Promise.all([
      client.page.setViewportSize(viewport),
      admin.page.setViewportSize(viewport),
    ]);

    const [clientBox, adminBox] = await Promise.all([
      contentBox(client.page),
      contentBox(admin.page),
    ]);
    expect(Math.abs(clientBox.left - adminBox.left)).toBeLessThanOrEqual(2);
    expect(Math.abs(clientBox.right - adminBox.right)).toBeLessThanOrEqual(2);
    expect(Math.abs(clientBox.top - adminBox.top)).toBeLessThanOrEqual(2);

    // Stesso menu laterale: larghezza, voce attiva e icone.
    expect(await sidebar(client.page)).toEqual(await sidebar(admin.page));

    await Promise.all([client.page.close(), admin.page.close()]);
  });
}

test("sotto lg le pagine cliente tengono gli spazi di sempre", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, E2E_USERS.learner.email);
  await expect(page).toHaveURL(/\/app\/bacheca$/);
  for (const path of ["/app", "/app/video", "/app/bacheca", "/app/chat", "/app/profilo"]) {
    await page.goto(path);
    await expect(page.locator("main#contenuto")).toBeVisible();
    const layout = await page.locator("main#contenuto").evaluate((main) => {
      const style = getComputedStyle(main);
      return {
        width: main.getBoundingClientRect().width,
        padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft],
        overflow: document.documentElement.scrollWidth - window.innerWidth,
      };
    });
    expect(layout, path).toEqual({
      width: 390,
      padding: ["24px", "16px", "112px", "16px"],
      overflow: 0,
    });
  }
});
