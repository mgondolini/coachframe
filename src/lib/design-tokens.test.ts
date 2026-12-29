import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { describe, expect, it } from "vitest";

/**
 * I colori stanno solo nei token di src/app/globals.css (tema WellUp): negli altri file .tsx
 * e .css niente esadecimali, rgb() o hsl() scritti a mano.
 */
const ROOT = join(process.cwd(), "src");
const TOKEN_FILE = join(ROOT, "app", "globals.css");
const COLOR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/gi;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return files(path);
    return /\.(tsx|css)$/.test(entry.name) ? [path] : [];
  });
}

describe("token di colore", () => {
  it("nessun colore scritto a mano fuori da globals.css", () => {
    const found = files(ROOT)
      .filter((path) => path !== TOKEN_FILE)
      .flatMap((path) =>
        readFileSync(path, "utf8")
          .split("\n")
          .flatMap((line, index) =>
            [...line.matchAll(COLOR)].map(
              (match) => `${relative(ROOT, path)}:${index + 1} ${match[0]}`,
            ),
          ),
      );
    expect(found).toEqual([]);
  });
});
