/**
 * Email di Supabase Auth generate dai testi in messages/<lingua>.json (area "emails").
 * Le manda Supabase, non l'app: per questo i template HTML si generano con
 * `npm run emails:build` e un test controlla che siano allineati ai testi.
 */
import { createTranslator } from "next-intl";

/** Segnaposto dei template di Supabase (Go template), passati come valori ai messaggi. */
const GO_VALUES = { newEmail: "{{ .NewEmail }}" };

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Escape dell'HTML, lasciando intatti i segnaposto {{ … }} di Supabase. */
function html(text) {
  return text
    .split(/({{[^}]*}})/)
    .map((part) => (part.startsWith("{{") ? part : escapeHtml(part)))
    .join("");
}

const TEMPLATES = {
  recovery: {
    file: "recovery.html",
    link: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reimposta-password",
  },
  emailChange: {
    file: "email-change.html",
    link: "{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change&next=/app/profilo?email=confermata",
  },
};

/** Testi di ogni email nell'area "emails". */
export const EMAIL_TEXT_KEYS = ["subject", "heading", "intro", "action", "footer"];

/** Chiave del template in supabase/config.jsonc (auth.email.template). */
export const CONFIG_KEYS = { recovery: "recovery", emailChange: "email_change" };

/**
 * @param {string} locale
 * @param {Record<string, unknown>} messages
 * @returns {{ name: string, file: string, subject: string, html: string }[]}
 */
export function renderEmailTemplates(locale, messages) {
  const t = createTranslator({ locale, messages, namespace: "emails" });
  return Object.entries(TEMPLATES).map(([name, { file, link }]) => {
    const text = (key) => html(t(`${name}.${key}`, GO_VALUES));
    return {
      name,
      file,
      subject: t(`${name}.subject`),
      html: [
        // Logo del marchio (le email non mostrano gli SVG): decorativo, il titolo dice tutto.
        `<p><img src="{{ .SiteURL }}/brand/wellup.png" alt="" width="162" height="32"></p>`,
        `<h2>${text("heading")}</h2>`,
        `<p>${text("intro")}</p>`,
        "<p>",
        `  <a href="${link}">`,
        `    ${text("action")}`,
        "  </a>",
        "</p>",
        `<p>${text("footer")}</p>`,
        "",
      ].join("\n"),
    };
  });
}

/** Sostituisce l'oggetto di un template in config.jsonc, lasciando il resto com'è. */
export function setSubject(config, configKey, subject) {
  const pattern = new RegExp(`("${configKey}": \\{\\s*"subject": )"[^"]*"`);
  if (!pattern.test(config)) throw new Error(`Template ${configKey} non trovato in config.jsonc`);
  return config.replace(pattern, `$1${JSON.stringify(subject)}`);
}
