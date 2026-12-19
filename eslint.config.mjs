import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    // Supabase si usa solo nei repository e nei client di src/lib/supabase.
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    // Gli script in scripts/ girano solo da terminale, lato server.
    ignores: ["src/server/repositories/**", "src/lib/supabase/**", "scripts/**", "e2e/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@supabase/*"],
              message:
                "Supabase si importa solo in src/server/repositories o src/lib/supabase. Passa da un service o da una Server Action.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "playwright-report/**",
    "test-results/**",
    "supabase/.temp/**",
    "src/types/database.ts",
  ]),
]);

export default eslintConfig;
