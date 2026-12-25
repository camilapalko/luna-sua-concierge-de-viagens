import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/ai-config";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type Attraction = {
  name: string;
  category: string;
  blurb: string;
  photo: string;
};

const BROAD_REGIONS = new Set([
  "europa",
  "brasil",
  "nordeste",
  "nordeste brasileiro",
  "sul do brasil",
  "america do sul",
  "america do norte",
  "america central",
  "estados unidos",
  "eua",
  "asia",
  "sudeste asiatico",
  "africa",
  "oceania",
  "caribe",
  "oriente medio",
  "mediterraneo",
  "mundo",
  "internacional",
  "destino a definir",
]);

function normalizeRegion(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function isBroadDestination(value: string): boolean {
  const norm = normalizeRegion(value);
  return !norm || BROAD_REGIONS.has(norm);
}

async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  let res = await fetch(url, init);
  for (const delay of [800, 1800, 3500]) {
    if (res.status !== 429 && res.status < 500) break;
    await new Promise((r) => setTimeout(r, delay));
    res = await fetch(url, init);
  }
  return res;
}

/**
 * Descobre as cidades/lugares exatos que a pessoa decidiu visitar lendo TANTO
 * o perfil inicial QUANTO as mensagens recentes da conversa com a Luna.
 * Isso resolve o caso em que o destino inicial era amplo (ex.: "Europa") e a
 * pessoa definiu as cidades durante o bate-papo (ex.: "Paris e Londres").
 */
export const resolveTripCities = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ tripId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<{ cities: string[]; needsCityInput: boolean }> => {
    const { data: trip } = await context.supabase
      .from("trips")
      .select("destination, profile")
      .eq("id", data.tripId)
      .maybeSingle();

    if (!trip) return { cities: [], needsCityInput: true };

    const { data: messages } = await context.supabase
      .from("messages")
      .select("role, content")
      .eq("trip_id", data.tripId)
      .order("created_at", { ascending: true })
      .limit(24);

    const profile = (trip.profile ?? {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
    const route = str(profile["route_choice"]);
    const specifics = str(profile["destination_specifics"]);
    const ignored = new Set(["Pode montar a rota pra mim", "Já sei quais lugares quero visitar"]);
    const profileHint = route || (ignored.has(specifics) ? "" : specifics);

    const chatTranscript = (messages ?? [])
      .slice(-14)
      .map((m) => `${m.role === "user" ? "Viajante" : "Luna"}: ${m.content.slice(0, 600)}`)
      .join("\n");

    const aiKey = process.env["GEMINI_API_KEY"];
    if (aiKey && (chatTranscript.length > 0 || profileHint.length > 0)) {
      const prompt = `Analise os dados desta viagem e extraia SOMENTE as cidades, ilhas ou destinos específicos (máximo 4) que o viajante escolheu ou está planejando visitar agora.

Destino inicial salvo: "${trip.destination}"
Detalhe inicial do perfil: "${profileHint}"
Trecho recente da conversa:
${chatTranscript}

REGRAS ESTRITAS:
1. Priorize SEMPRE o que o Viajante definiu ou confirmou mais recentemente na conversa (se o viajante mudou de ideia na conversa, vale a escolha mais recente).
2. NUNCA devolva continentes ou regiões amplas genéricas como "Europa", "Nordeste Brasileiro", "Ásia", "América do Sul" ou "Estados Unidos" se não houver cidade/região específica escolhida. Se o viajante escolheu um país pequeno/específico ou cidade/ilha/serra (ex.: "Lisboa", "Porto", "Roma", "Costa Amalfitana", "São Miguel dos Milagres", "Gramado", "Bariloche"), inclua com o país/estado para evitar ambiguidade (ex.: "Roma, Itália", "Lisboa, Portugal").
3. Se AINDA NÃO houver nenhuma cidade ou local específico decidido pelo viajante (apenas um continente/região ampla como "Europa" ou a Luna apenas listou opções que o viajante ainda não escolheu), devolva um array vazio [].
4. Responda SOMENTE um JSON válido no formato: {"cities": ["Cidade 1, País", "Cidade 2, País"]}`;

      try {
        const res = await fetchWithRetry(GEMINI_CHAT_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${aiKey}`,
          },
          body: JSON.stringify({
            model: GEMINI_MODEL,
            messages: [{ role: "user", content: prompt }],
            stream: false,
            max_tokens: 400,
            reasoning_effort: "low",
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const content = json.choices?.[0]?.message?.content ?? "";
          const match = /\{[\s\S]*\}/.exec(content);
          if (match) {
            const parsed = JSON.parse(match[0]) as { cities?: unknown };
            if (Array.isArray(parsed.cities)) {
              const extracted = parsed.cities
                .filter((c): c is string => typeof c === "string")
                .map((c) => c.trim().slice(0, 80))
                .filter((c) => c.length > 1 && !isBroadDestination(c))
                .slice(0, 4);
              if (extracted.length > 0) {
                return { cities: extracted, needsCityInput: false };
              }
            }
          }
        }
      } catch (error) {
        console.error("resolveTripCities: erro na extração via IA", error);
      }
    }

    // Fallback determinístico caso a IA não responda
    const fallbackList = profileHint
      .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
      .map((c) => c.trim())
      .filter((c) => Boolean(c) && !isBroadDestination(c))
      .slice(0, 4);

    if (fallbackList.length > 0) {
      return { cities: fallbackList, needsCityInput: false };
    }

    if (!isBroadDestination(trip.destination)) {
      return { cities: [trip.destination.trim()], needsCityInput: false };
    }

    return { cities: [], needsCityInput: true };
  });

// Sugere atrações do destino específico (para o "deslize pra descobrir").
export const discoverAttractions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        destination: z.string().min(1).max(120),
        interests: z.array(z.string().max(60)).max(8).optional(),
        days: z.string().max(40).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<{ attractions: Attraction[] }> => {
    const aiKey = process.env["GEMINI_API_KEY"];
    const destination = data.destination.trim().slice(0, 120);
    if (!aiKey || !destination) return { attractions: [] };
    const interests = (data.interests ?? []).slice(0, 8).join(", ") || "variados";
    const days = (data.days ?? "").slice(0, 40) || "não informado";
    const prompt = `Liste 10 atrações ou experiências reais e emblemáticas LOCALIZADAS ESTRITAMENTE EM "${destination}" (apenas dentro dessa cidade/região específica ou bate-volta imediato; NUNCA inclua lugares de outros países nem de outras cidades distantes), variadas (pontos históricos, natureza, cultura, gastronomia, passeios locais), priorizando os interesses: ${interests}. Duração da viagem: ${days}. Devolva SOMENTE um JSON válido (sem markdown): um array de objetos {"name": "Nome oficial da atração, Cidade", "category": "Categoria curta", "blurb": "Frase curta em português do Brasil (máx. 90 caracteres) dizendo por que vale a pena"}.`;
    try {
      const res = await fetchWithRetry(GEMINI_CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiKey}` },
        body: JSON.stringify({
          model: GEMINI_MODEL,
          messages: [{ role: "user", content: prompt }],
          stream: false,
          max_tokens: 4096,
          reasoning_effort: "low",
        }),
      });
      if (!res.ok) {
        console.error(`discoverAttractions: HTTP ${res.status}`);
        return { attractions: [] };
      }
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content ?? "";
      const match = /\[[\s\S]*\]/.exec(content);
      if (!match) return { attractions: [] };
      const raw = JSON.parse(match[0]) as unknown;
      if (!Array.isArray(raw)) return { attractions: [] };
      const items = raw
        .filter(
          (x): x is { name: string; category?: unknown; blurb?: unknown } =>
            !!x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string",
        )
        .slice(0, 16);
      const attractions = items.map((it) => ({
        name: it.name.slice(0, 120),
        category: typeof it.category === "string" ? it.category.slice(0, 30) : "",
        blurb: typeof it.blurb === "string" ? it.blurb.slice(0, 160) : "",
        photo: "",
      }));
      return { attractions };
    } catch (error) {
      console.error("discoverAttractions: erro", error);
      return { attractions: [] };
    }
  });

// Resolve as fotos em segundo plano (depois que os cards já apareceram).
export const attractionPhotos = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ names: z.array(z.string().max(120)).max(16) }).parse(input),
  )
  .handler(async ({ data }): Promise<{ photos: string[] }> => {
    const names = (data.names ?? []).slice(0, 16).map((n) => String(n).slice(0, 120));
    try {
      const { newPhotosWithin, photoFor, resolvePhotoUrls } = await import("@/lib/places.server");
      const urls = await resolvePhotoUrls(names, newPhotosWithin(44));
      return { photos: names.map((n) => photoFor(urls, n)) };
    } catch (error) {
      console.error("attractionPhotos: erro", error);
      return { photos: names.map(() => "") };
    }
  });
