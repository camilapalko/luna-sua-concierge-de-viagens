import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { sanitizeSharedItinerary } from "@/lib/itinerary";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const tripIdSchema = z.object({ tripId: z.string().uuid() });
const answersSchema = z.record(
  z.string().max(80),
  z.union([z.string().max(500), z.array(z.string().max(200)).max(30)]),
);
// Teto generoso para um roteiro completo; impede gravar megabytes arbitrarios.
const MAX_ITINERARY_CHARS = 200_000;

export type TripRow = {
  id: string;
  destination: string;
  origin: string | null;
  title: string | null;
  status: "planejando" | "finalizada";
  profile: Record<string, string | string[]>;
  created_at: string;
  share_token: string | null;
  share_enabled: boolean;
  itinerary_content: string | null;
};

export type MessageRow = {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
};

export const listTrips = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("trips")
      .select("id, destination, origin, title, status, profile, created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as unknown as TripRow[];
  });

export const getTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => tripIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: trip, error } = await context.supabase
      .from("trips")
      .select(
        "id, destination, origin, title, status, profile, created_at, share_token, share_enabled, itinerary_content",
      )
      .eq("id", data.tripId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!trip) throw new Error("Viagem não encontrada");

    const { data: messages, error: msgError } = await context.supabase
      .from("messages")
      .select("id, role, content, created_at")
      .eq("trip_id", data.tripId)
      .order("created_at", { ascending: true });
    if (msgError) throw new Error(msgError.message);

    return {
      trip: trip as unknown as TripRow,
      messages: (messages ?? []) as unknown as MessageRow[],
    };
  });

export const createTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        destination: z.string().max(160),
        origin: z.string().max(160).nullable().optional(),
        profile: answersSchema,
        firstMessage: z.string().min(1).max(8000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const safeProfile = { ...data.profile };
    delete safeProfile["__research"];

    const { data: trip, error } = await context.supabase
      .from("trips")
      .insert({
        user_id: context.userId,
        destination: data.destination || "Destino a definir",
        origin: data.origin ?? null,
        title: data.destination || "Nova viagem",
        profile: safeProfile as never,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    const { error: msgError } = await context.supabase.from("messages").insert({
      trip_id: trip.id,
      role: "user",
      content: data.firstMessage,
    });
    if (msgError) throw new Error(msgError.message);

    return { tripId: trip.id as string };
  });

export const updateTripStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        tripId: z.string().uuid(),
        status: z.enum(["planejando", "finalizada"]),
        itineraryContent: z.string().max(MAX_ITINERARY_CHARS).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    // Sempre que a viagem vira "finalizada" (ou é reconfirmada assim depois
    // de uma edição), guardamos o texto bruto do roteiro em itinerary_content.
    // É esse campo — e só ele — que alimenta a página pública de
    // compartilhamento, mantendo a conversa inteira fora do link público.
    const update: { status: "planejando" | "finalizada"; itinerary_content?: string } = {
      status: data.status,
    };
    if (data.itineraryContent) {
      update.itinerary_content = sanitizeSharedItinerary(data.itineraryContent);
    }

    const { error } = await context.supabase.from("trips").update(update).eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// Salva uma edição direta do roteiro (remover/reordenar atividades na tela,
// sem passar pela IA). Grava como uma nova mensagem "assistant" — assim
// findLatestItinerary() já pega essa versão como a mais recente na próxima
// leitura — e também atualiza trips.itinerary_content, que é o campo que
// alimenta a página pública de compartilhamento.
export const saveItineraryEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({ tripId: z.string().uuid(), content: z.string().min(1).max(MAX_ITINERARY_CHARS) })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const sanitized = sanitizeSharedItinerary(data.content);
    const { error: msgError } = await context.supabase.from("messages").insert({
      trip_id: data.tripId,
      role: "assistant",
      content: sanitized,
    });
    if (msgError) throw new Error(msgError.message);

    const { error } = await context.supabase
      .from("trips")
      .update({ status: "finalizada", itinerary_content: sanitized })
      .eq("id", data.tripId);
    if (error) throw new Error(error.message);

    return { ok: true };
  });

export const renameTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        tripId: z.string().uuid(),
        title: z.string().trim().min(1).max(120),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const cleanTitle = data.title.replace(/[—–]/g, "·").trim();
    const { error } = await context.supabase
      .from("trips")
      .update({ title: cleanTitle })
      .eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true, title: cleanTitle };
  });

export const deleteTrip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => tripIdSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("trips").delete().eq("id", data.tripId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

function normalizeCoordKey(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

async function geocodePlaceLive(
  query: string,
  googleApiKey: string | undefined,
): Promise<{ placeId: string | null; lat: number; lng: number } | null> {
  if (googleApiKey) {
    try {
      const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": googleApiKey,
          "X-Goog-FieldMask": "places.id,places.location",
        },
        body: JSON.stringify({ textQuery: query, languageCode: "pt-BR", maxResultCount: 1 }),
      });
      if (res.ok) {
        const payload = (await res.json()) as {
          places?: Array<{ id?: string; location?: { latitude?: number; longitude?: number } }>;
        };
        const first = payload.places?.[0];
        if (first?.location?.latitude != null && first.location.longitude != null) {
          return {
            placeId: first.id ?? null,
            lat: first.location.latitude,
            lng: first.location.longitude,
          };
        }
      }
    } catch {
      // fallback abaixo
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=pt-BR&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "LunaConciergeViagens/1.0 (https://luna-travel-concierge.lovable.app)",
      },
    });
    if (res.ok) {
      const items = (await res.json()) as Array<{ lat?: string; lon?: string; place_id?: number }>;
      const hit = items[0];
      const lat = hit?.lat ? Number.parseFloat(hit.lat) : Number.NaN;
      const lng = hit?.lon ? Number.parseFloat(hit.lon) : Number.NaN;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return {
          placeId: hit?.place_id ? `osm:${hit.place_id}` : null,
          lat,
          lng,
        };
      }
    }
  } catch {
    // silencioso
  }

  return null;
}

export const getPlaceCoordinates = createServerFn({ method: "POST" })
  // Funcao publica que usa a service role: limita o tamanho da consulta e
  // geocodifica sob demanda paradas que ainda nao estavam em place_photos.
  .inputValidator((input: unknown) =>
    z.object({ names: z.array(z.string().max(160)).max(40) }).parse(input),
  )
  .handler(async ({ data }): Promise<Array<{ name: string; lat: number; lng: number }>> => {
    if (!data.names.length) return [];
    const [{ getRequest }, { checkRateLimit, clientKeyFromRequest }, { supabaseAdmin }] =
      await Promise.all([
        import("@tanstack/react-start/server"),
        import("@/lib/rate-limit.server"),
        import("@/integrations/supabase/client.server"),
      ]);
    if (!checkRateLimit(`coords:${clientKeyFromRequest(getRequest())}`, 60, 60_000)) {
      return [];
    }

    const requested = Array.from(
      new Set(data.names.map((n) => n.trim()).filter((n) => n.length > 0)),
    );
    const lookupKeys = new Set<string>();
    for (const raw of requested) {
      lookupKeys.add(normalizeCoordKey(raw));
      const commaIdx = raw.indexOf(",");
      if (commaIdx > 0) {
        lookupKeys.add(normalizeCoordKey(raw.slice(0, commaIdx)));
      }
    }

    const { data: rows } = await supabaseAdmin
      .from("place_photos")
      .select("query, lat, lng")
      .in("query", Array.from(lookupKeys));

    const coordByKey = new Map<string, { lat: number; lng: number }>();
    for (const row of rows ?? []) {
      if (row.lat != null && row.lng != null) {
        coordByKey.set(normalizeCoordKey(row.query), {
          lat: row.lat as number,
          lng: row.lng as number,
        });
      }
    }

    const missing: string[] = [];
    for (const raw of requested) {
      const fullKey = normalizeCoordKey(raw);
      const baseKey = raw.includes(",") ? normalizeCoordKey(raw.slice(0, raw.indexOf(","))) : "";
      if (!coordByKey.has(fullKey) && (!baseKey || !coordByKey.has(baseKey))) {
        missing.push(raw);
      }
    }

    if (missing.length > 0) {
      const googleApiKey = process.env["GOOGLE_MAPS_API_KEY"];
      await Promise.all(
        missing.slice(0, 12).map(async (raw) => {
          const fullKey = normalizeCoordKey(raw);
          const resolved = await geocodePlaceLive(raw, googleApiKey);
          if (!resolved) return;
          coordByKey.set(fullKey, { lat: resolved.lat, lng: resolved.lng });
          try {
            await supabaseAdmin.from("place_photos").upsert(
              {
                query: fullKey,
                google_place_id: resolved.placeId,
                lat: resolved.lat,
                lng: resolved.lng,
              },
              { onConflict: "query" },
            );
          } catch {
            // ignora erro de cache
          }
        }),
      );
    }

    const results: Array<{ name: string; lat: number; lng: number }> = [];
    for (const raw of requested) {
      const fullKey = normalizeCoordKey(raw);
      const baseKey = raw.includes(",") ? normalizeCoordKey(raw.slice(0, raw.indexOf(","))) : "";
      const hit = coordByKey.get(fullKey) ?? (baseKey ? coordByKey.get(baseKey) : undefined);
      if (hit) {
        results.push({ name: fullKey, lat: hit.lat, lng: hit.lng });
      }
    }
    return results;
  });
