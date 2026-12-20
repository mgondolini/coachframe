import { type Browser, expect, type Page, test } from "@playwright/test";

import { login } from "./helpers";
import { E2E_USERS } from "./users";

// Bacheca in tempo reale (B-04, B-05, NT-01, NT-03): due browser aperti insieme. Un post e un
// commento scritti in uno compaiono nell'altro senza ricaricare la pagina.
test.describe.configure({ mode: "serial" });

const run = Date.now().toString(36).slice(-5);
const texts = {
  post: `Chi mi aiuta con il listino ${run}? Grazie`,
  comment: `Ti scrivo in privato ${run}`,
  reply: `Perfetto ${run}`,
};

async function openAs(browser: Browser, email: string, area: RegExp): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, email);
  await expect(page).toHaveURL(area);
  return page;
}

test("post, menzione, commento e Mi piace arrivano nell'altro browser", async ({ browser }) => {
  const client = await openAs(browser, E2E_USERS.poster.email, /\/app$/);
  const coach = await openAs(browser, E2E_USERS.coach.email, /\/admin\/clienti$/);
  await client.goto("/app/bacheca");
  await coach.goto("/admin/bacheca");
  await expect(coach.getByRole("heading", { level: 1, name: "Bacheca" })).toBeVisible();

  // La cliente scrive un post e menziona la coach dall'elenco che si apre con @.
  const textarea = client.getByLabel("Scrivi un post");
  await textarea.fill(texts.post.replace(" Grazie", ""));
  await textarea.press("End");
  await textarea.pressSequentially(" @Cor");
  const option = client.getByRole("option", { name: /Cora Test/ });
  await expect(option).toBeVisible();
  await textarea.press("Enter");
  await expect(textarea).toHaveValue(`${texts.post.replace(" Grazie", "")} @Cora Test `);
  await textarea.pressSequentially("Grazie");
  await client
    .getByRole("form", { name: "Nuovo post" })
    .getByRole("button", { name: "Vendite", exact: true })
    .click();
  await client.getByRole("button", { name: "Pubblica" }).click();
  await expect(client.getByText("Post pubblicato.")).toBeVisible();

  // Nel browser della coach il post compare senza ricaricare, con la menzione evidenziata.
  const coachPost = coach.getByRole("article").filter({ hasText: `listino ${run}` });
  await expect(coachPost).toBeVisible({ timeout: 15_000 });
  await expect(coachPost.locator("[data-mention]")).toHaveText("@Cora Test");
  // La campanella si accende: solo tipo di evento e link, niente testo del post.
  const coachBell = coach.getByRole("button", { name: /^Notifiche, 1 da leggere/ }).first();
  await expect(coachBell).toBeAttached({ timeout: 15_000 });

  // La coach commenta: il commento compare nel browser della cliente.
  await coachPost.getByLabel("Scrivi un commento").fill(texts.comment);
  await coachPost.getByLabel("Scrivi un commento").press("Enter");
  await expect(coachPost.getByText(texts.comment)).toBeVisible();

  const clientPost = client.getByRole("article").filter({ hasText: `listino ${run}` });
  await expect(clientPost.getByText(texts.comment)).toBeVisible({ timeout: 15_000 });
  await expect(clientPost.getByText("1 commento")).toBeVisible();
  await expect(
    client.getByRole("button", { name: /^Notifiche, 1 da leggere/ }).first(),
  ).toBeAttached({ timeout: 15_000 });

  // Mi piace sul post e risposta alla coach, già menzionata.
  const like = clientPost.getByRole("button", { name: /^Mi piace al post di Gaia/ });
  await like.click();
  await expect(like).toHaveAttribute("aria-pressed", "true");
  await expect(clientPost.getByText("1 Mi piace")).toBeVisible();
  await clientPost.getByRole("button", { name: "Rispondi a Cora Test" }).click();
  const reply = clientPost.getByLabel("La tua risposta a Cora Test");
  await expect(reply).toHaveValue("@Cora Test ");
  await reply.pressSequentially(texts.reply);
  await reply.press("Enter");
  await expect(clientPost.getByText(texts.reply)).toBeVisible();
  await expect(coachPost.getByText(texts.reply)).toBeVisible({ timeout: 15_000 });

  // La coach apre la notifica della menzione: porta alla pagina del post.
  await coach.reload();
  const bell = coach.getByRole("button", { name: /^Notifiche, \d+ da leggere/ });
  await bell.filter({ visible: true }).click();
  // La più recente è la menzione nella risposta: porta al commento.
  await coach
    .getByRole("menuitem", { name: /Nuova menzione in bacheca/ })
    .first()
    .click();
  await expect(coach).toHaveURL(/\/admin\/bacheca\/post\/[0-9a-f-]{36}\?commento=/);
  await expect(coach.getByRole("article")).toContainText(`listino ${run}`);
  await expect(coach.getByRole("article").getByText(texts.reply)).toBeVisible();

  // "Ti hanno menzionato" nella bacheca della coach.
  await coach.goto("/admin/bacheca");
  await expect(
    coach
      .getByRole("region", { name: "Ti hanno menzionato" })
      .getByText(/Menzione di Gaia Test in un post/),
  ).toBeVisible();

  // Nella Home della cliente, "Ultimi post della bacheca".
  await client.goto("/app");
  const latest = client.getByRole("region", { name: "Ultimi post della bacheca" });
  await expect(latest.getByText(`listino ${run}`)).toBeVisible();
  await expect(latest.getByText("2 commenti", { exact: false }).first()).toBeVisible();
});
