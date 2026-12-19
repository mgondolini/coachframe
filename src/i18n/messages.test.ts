import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import messages from "../../messages/it.json";
import {
  CONFIG_KEYS,
  EMAIL_TEXT_KEYS,
  renderEmailTemplates,
} from "../../scripts/email-templates.mjs";

/**
 * Ogni chiave usata nel codice esiste in messages/it.json e nessuna chiave resta inutilizzata.
 *
 * Il test legge i traduttori (useTranslations / getTranslations con il loro namespace) e le
 * loro chiamate. Una chiave costruita a runtime (t(`phase.${enumKey(phase)}`) o t(variabile))
 * conta come uso di tutte le chiavi sotto quel prefisso. Contano anche le chiavi complete
 * scritte come stringa, es. i codici d'errore "validation.phoneRequired".
 */

const ROOT = join(__dirname, "..", "..");
const SOURCE_DIRS = ["src", "scripts"];
const IGNORED = [/\.test\.tsx?$/, /^src\/types\/database\.ts$/, /^src\/app\/dev\//];

function leaves(value: unknown, prefix = ""): string[] {
  if (typeof value === "string") return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    leaves(child, prefix ? `${prefix}.${key}` : key),
  );
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    const rel = relative(ROOT, path);
    if (!/\.(ts|tsx|mjs)$/.test(name) || IGNORED.some((pattern) => pattern.test(rel))) return [];
    return [path];
  });
}

/** Divide per virgole di primo livello: "a, f(b, c), d" → ["a", "f(b, c)", "d"]. */
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of text) {
    if ("([{".includes(char)) depth += 1;
    if (")]}".includes(char)) depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else current += char;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

const TRANSLATOR = /(?:useTranslations|getTranslations)\(\s*(?:"([^"]*)")?\s*\)/;

type Translator = { name: string; ns: string; at: number };

/**
 * Dichiarazioni dei traduttori, con la posizione: una chiamata usa la dichiarazione più
 * vicina che la precede (in un file più funzioni possono chiamare "t" il loro traduttore).
 */
function translators(source: string): Translator[] {
  const found: Translator[] = [];
  const single = new RegExp(`const (\\w+) = (?:await )?${TRANSLATOR.source}`, "g");
  for (const match of source.matchAll(single)) {
    found.push({ name: match[1]!, ns: match[2] ?? "", at: match.index });
  }

  const destructured = /const \[([^\]]+)\] = await Promise\.all\(\[([\s\S]*?)\]\);/g;
  for (const match of source.matchAll(destructured)) {
    const names = splitTopLevel(match[1]!);
    const values = splitTopLevel(match[2]!);
    names.forEach((name, index) => {
      const call = TRANSLATOR.exec(values[index] ?? "");
      if (call) found.push({ name, ns: call[1] ?? "", at: match.index });
    });
  }
  return found.sort((a, b) => a.at - b.at);
}

type Usage = { exact: Set<string>; prefixes: Set<string>; places: Map<string, string> };

function collectUsage(allKeys: Set<string>): Usage {
  const usage: Usage = { exact: new Set(), prefixes: new Set(), places: new Map() };
  const fullKey = (ns: string, key: string) => (ns ? `${ns}.${key}` : key);

  for (const dir of SOURCE_DIRS) {
    for (const file of sourceFiles(join(ROOT, dir))) {
      const source = readFileSync(file, "utf8");
      const rel = relative(ROOT, file);

      const declared = translators(source);
      for (const name of new Set(declared.map((translator) => translator.name))) {
        const calls = new RegExp(`\\b${name}(?:\\.rich|\\.markup|\\.has)?\\(\\s*([^,)]+)`, "g");
        for (const match of source.matchAll(calls)) {
          const owner = declared
            .filter((translator) => translator.name === name && translator.at < match.index)
            .at(-1);
          if (!owner) continue;
          const ns = owner.ns;
          const arg = match[1]!.trim();
          const literal = /^"([^"]+)"$/.exec(arg);
          const template = /^`([^`$]*)\$\{/.exec(arg);
          if (literal) {
            usage.exact.add(fullKey(ns, literal[1]!));
            usage.places.set(fullKey(ns, literal[1]!), rel);
          } else if (template) {
            usage.prefixes.add(fullKey(ns, template[1]!));
          } else if (ns) {
            // Chiave in una variabile: vale tutto il namespace (es. tRoles(user.role)).
            usage.prefixes.add(`${ns}.`);
          }
        }
      }

      // Chiavi complete come stringa: codici d'errore, chiavi passate ad altri componenti.
      for (const match of source.matchAll(/"([a-z][A-Za-z]*(?:\.[a-zA-Z]+)+)"/g)) {
        if (allKeys.has(match[1]!)) usage.exact.add(match[1]!);
      }
    }
  }

  // Le email le genera scripts/email-templates.mjs: usano tutte le loro chiavi.
  for (const name of Object.keys(CONFIG_KEYS)) {
    for (const key of EMAIL_TEXT_KEYS) usage.exact.add(`emails.${name}.${key}`);
  }
  return usage;
}

const allKeys = new Set(leaves(messages));
const usage = collectUsage(allKeys);

describe("messages/it.json", () => {
  it("contiene ogni chiave usata nel codice", () => {
    const missing = [...usage.exact]
      .filter((key) => !allKeys.has(key))
      .map((key) => `${key} (${usage.places.get(key) ?? "?"})`);
    expect(missing).toEqual([]);
  });

  it("non ha chiavi inutilizzate", () => {
    const unused = [...allKeys].filter(
      (key) =>
        !usage.exact.has(key) && ![...usage.prefixes].some((prefix) => key.startsWith(prefix)),
    );
    expect(unused).toEqual([]);
  });

  it("usa chiavi in camelCase", () => {
    const wrong = [...allKeys].filter((key) =>
      key.split(".").some((part) => !/^[a-z][a-zA-Z0-9]*$/.test(part)),
    );
    expect(wrong).toEqual([]);
  });

  it("ha messaggi validi per il formatter (ICU)", () => {
    const errors: string[] = [];
    const t = createTranslator({
      locale: "it",
      messages,
      onError: (error) => errors.push(error.message),
    });
    const markup = t.markup as unknown as (key: string, values: Record<string, unknown>) => string;
    const flat = (key: string) =>
      key
        .split(".")
        .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], messages);
    for (const key of allKeys) {
      const text = String(flat(key));
      const values: Record<string, unknown> = {};
      for (const match of text.matchAll(/\{(\w+)/g)) values[match[1]!] = 1;
      for (const match of text.matchAll(/<(\w+)>/g)) values[match[1]!] = (chunks: string) => chunks;
      markup(key, values);
    }
    expect(errors).toEqual([]);
  });
});

describe("email di Supabase", () => {
  it("i template in supabase/ corrispondono ai testi (npm run emails:build)", () => {
    const config = readFileSync(join(ROOT, "supabase/config.jsonc"), "utf8");
    for (const template of renderEmailTemplates("it", messages)) {
      const file = readFileSync(join(ROOT, "supabase/templates", template.file), "utf8");
      expect(file).toBe(template.html);
      expect(config).toContain(
        `"${CONFIG_KEYS[template.name as keyof typeof CONFIG_KEYS]}": {\n          "subject": ${JSON.stringify(template.subject)}`,
      );
    }
  });
});

describe("messaggio di invito su WhatsApp", () => {
  it("contiene solo nome dell'app e link (N-05)", () => {
    const t = createTranslator({ locale: "it", messages, namespace: "whatsapp" });
    expect(
      t("inviteMessage", { name: "Lucia", appName: "Coachframe", link: "https://x.it/invito/abc" }),
    ).toBe(
      "Ciao Lucia, ecco il tuo link personale per entrare in Coachframe: https://x.it/invito/abc",
    );
  });
});
