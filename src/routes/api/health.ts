import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/health")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { error } = await supabaseAdmin.from("place_photos").select("id").limit(1);
          return new Response(JSON.stringify({ ok: !error, ts: new Date().toISOString() }), {
            status: error ? 503 : 200,
            headers: {
              "content-type": "application/json",
              "cache-control": "no-store",
            },
          });
        } catch {
          return new Response(JSON.stringify({ ok: false, ts: new Date().toISOString() }), {
            status: 503,
            headers: {
              "content-type": "application/json",
              "cache-control": "no-store",
            },
          });
        }
      },
    },
  },
});
