import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";
import i18next from "eslint-plugin-i18next";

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
  {
    // Testi dell'interfaccia solo in messages/: un testo scritto a mano nel JSX è un errore.
    files: ["src/**/*.tsx"],
    ignores: ["src/**/*.test.tsx", "src/app/dev/**"],
    plugins: { i18next },
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          // Solo gli attributi che si vedono o si leggono con lo screen reader.
          "jsx-attributes": {
            include: [
              "alt",
              "aria-label",
              "aria-description",
              "aria-valuetext",
              "title",
              "placeholder",
              "label",
              "description",
              "hint",
              "confirmLabel",
            ],
          },
          // Chiavi dei testi e valori tecnici dentro il JSX.
          callees: {
            exclude: [
              "t\\w*",
              "t\\w*\\.(rich|markup|has)",
              "errorText",
              "register",
              "format\\.\\w+",
              "cn",
              "enumKey",
              "\\w+\\.(includes|indexOf|startsWith|endsWith)",
            ],
          },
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
