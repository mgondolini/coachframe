import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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

export default nextConfig;
