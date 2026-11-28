import { defineConfig, type UserConfig } from "vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";

export default defineConfig((env) => {
  const isDevBuild = env.command === "build" && env.mode === "development";

  const plugins = [
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
  ];
  // Nitro builds the Worker bundle for Cloudflare (cloudflare-module) on production builds.
  // Binding D1/R2 otomatis dibawa dari wrangler.jsonc di root oleh preset nitro.
  if (env.command === "build") plugins.push(nitro({ preset: "cloudflare-module" }));
  plugins.push(viteReact());

  const config: UserConfig = {
    css: { transformer: "lightningcss" },
    resolve: {
      alias: { "@": `${process.cwd()}/src` },
      dedupe: [
        "react",
        "react-dom",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
    optimizeDeps: {
      include: [
        "react",
        "react-dom",
        "react-dom/client",
        "react/jsx-runtime",
        "react/jsx-dev-runtime",
      ],
      ignoreOutdatedRequests: true,
    },
    server: { host: "::", port: 8080 },
    plugins,
  };

  // Never set ssr.external or resolve.external: the Worker has no runtime module
  // resolution, so the build fails. Never add compression (compressPublicAssets,
  // vite-plugin-compression): hosting already compresses at the edge.
  if (isDevBuild) {
    config.environments = {
      client: { define: { "process.env.NODE_ENV": JSON.stringify("development") } },
    };
    config.build = { minify: false };
  }

  return config;
});
