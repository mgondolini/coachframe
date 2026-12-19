import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Testi dell'interfaccia: configurazione in src/i18n/request.ts.
const withNextIntl = createNextIntlPlugin();

/**
 * Commit della build, mostrato da /api/health.
 * Netlify lo passa in COMMIT_REF, GitHub Actions in GITHUB_SHA, il Dockerfile in APP_COMMIT.
 */
const appCommit =
  process.env.COMMIT_REF ?? process.env.GITHUB_SHA ?? process.env.APP_COMMIT ?? "sviluppo";

const nextConfig: NextConfig = {
  env: { APP_COMMIT: appCommit },
  // Server autonomo per il Dockerfile. Netlify usa il suo runtime e non dipende da questo.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
