import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, loadEnv } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ command, mode }) => {
  const loadedEnv = loadEnv(mode, process.cwd(), "VITE_");
  const envDefine: Record<string, string> = {};
  for (const [key, value] of Object.entries(loadedEnv)) {
    envDefine[`import.meta.env.${key}`] = JSON.stringify(value);
  }

  return {
    define: envDefine,
    resolve: {
      alias: { "@": resolve(process.cwd(), "src") },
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
    },
    server: {
      host: "::",
      port: 8080,
    },
    plugins: [
      tailwindcss(),
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart({
        // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
        server: { entry: "server" },
        importProtection: {
          behavior: "error",
          client: {
            files: ["**/server/**"],
            specifiers: ["server-only"],
          },
        },
      }),
      ...(command === "build"
        ? [
            nitro({
              preset: "cloudflare-module",
              plugins: ["./server/plugins/supabase-keepalive.ts"],
              cloudflare: {
                nodeCompat: true,
                deployConfig: true,
                wrangler: {
                  name: "luna-concierge",
                  vars: {
                    SUPABASE_URL: "https://kcbefkcbpwfjibterhzu.supabase.co",
                    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_v2ZxFBR9UbpmU1LDerAWwA_jl2vc-ie",
                  },
                  // Registros do servidor: sem isso, cada publicação desliga o painel.
                  observability: { logs: { enabled: true, invocation_logs: true, persist: true } },
                  triggers: {
                    // Ping leve a cada 3 dias (12h UTC) para manter o Supabase Free ativo
                    crons: ["0 */12 * * *"],
                  },
                },
              },
            }),
          ]
        : []),
      viteReact(),
    ],
  };
});
