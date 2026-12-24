import { definePlugin } from "nitro";

type ScheduledEnv = Record<string, string | undefined>;

export default definePlugin((nitroApp) => {
  nitroApp.hooks.hook("cloudflare:scheduled", async ({ env }) => {
    const bindings = (env ?? {}) as ScheduledEnv;
    const supabaseUrl =
      bindings["SUPABASE_URL"] ??
      bindings["VITE_SUPABASE_URL"] ??
      process.env["SUPABASE_URL"] ??
      process.env["VITE_SUPABASE_URL"];
    const serviceKey =
      bindings["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const fallbackKey =
      bindings["SUPABASE_PUBLISHABLE_KEY"] ??
      bindings["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      process.env["SUPABASE_PUBLISHABLE_KEY"] ??
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
    const supabaseKey = serviceKey ?? fallbackKey;

    if (!supabaseUrl || !supabaseKey) return;

    const baseUrl = supabaseUrl.replace(/\/+$/, "");
    const headers: Record<string, string> = {
      apikey: supabaseKey,
      "Cache-Control": "no-cache",
    };
    if (!supabaseKey.startsWith("sb_")) {
      headers["Authorization"] = `Bearer ${supabaseKey}`;
    }

    try {
      if (serviceKey) {
        await fetch(`${baseUrl}/rest/v1/place_photos?on_conflict=query`, {
          method: "POST",
          headers: {
            ...headers,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=minimal",
          },
          body: JSON.stringify({
            query: "__keepalive__",
            created_at: new Date().toISOString(),
          }),
        });
      }
      await fetch(`${baseUrl}/rest/v1/place_photos?select=id,created_at&limit=1`, {
        headers,
      });
    } catch (err) {
      console.error("[supabase-keepalive] Falha no ping agendado:", err);
    }
  });
});