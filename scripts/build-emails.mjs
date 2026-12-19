/**
 * Rigenera le email di Supabase Auth dai testi: supabase/templates/*.html e gli oggetti in
 * supabase/config.jsonc. Uso: npm run emails:build (dopo aver cambiato l'area "emails").
 * In produzione i testi vanno poi incollati nella dashboard di Supabase (vedi README).
 */
import { readFileSync, writeFileSync } from "node:fs";

import { CONFIG_KEYS, renderEmailTemplates, setSubject } from "./email-templates.mjs";

const root = new URL("../", import.meta.url);
const messages = JSON.parse(readFileSync(new URL("messages/it.json", root), "utf8"));
const configUrl = new URL("supabase/config.jsonc", root);
let config = readFileSync(configUrl, "utf8");

for (const template of renderEmailTemplates("it", messages)) {
  writeFileSync(new URL(`supabase/templates/${template.file}`, root), template.html);
  config = setSubject(config, CONFIG_KEYS[template.name], template.subject);
  console.log(`✓ ${template.file}: ${template.subject}`);
}
writeFileSync(configUrl, config);
