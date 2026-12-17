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
    const supabaseKey =
      bindings["SUPABASE_SERVICE_ROLE_KEY"] ??
      bindings["SUPABASE_PUBLISHABLE_KEY"] ??
      bindings["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
      process.env["SUPABASE_SERVICE_ROLE_KEY"] ??
      process.env["SUPABASE_PUBLISHABLE_KEY"] ??
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

    if (!supabaseUrl || !supabaseKey) return;

    const headers: Record<string, string> = {
      apikey: supabaseKey,
    };
    if (!supabaseKey.startsWith("sb_")) {
      headers["Authorization"] = `Bearer ${supabaseKey}`;
    }

    try {
      await fetch(`${supabaseUrl.replace(/\/+$/, "")}/rest/v1/place_photos?select=id&limit=1`, {
        headers,
      });
    } catch (err) {
      console.error("[supabase-keepalive] Falha no ping agendado:", err);
    }
  });
});
