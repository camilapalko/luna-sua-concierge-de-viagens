// Pesquisa na web (Google Search via Gemini) sobre os destinos da viagem:
//  1) Faixas REAIS e atuais de preços (passagens, diárias de hotéis na faixa
//     do viajante e ingressos/passeios principais em R$), sem precisar de API
//     externa paga;
//  2) Atrações fechadas/em obras, eventos, greves, taxas novas e reservas
//     antecipadas.
// Roda UMA vez por viagem (salvo no perfil em "__research") e nunca quebra o
// chat: em qualquer falha ou demora devolve null.
import { GEMINI_MODEL } from "@/lib/ai-config";
const MODEL = GEMINI_MODEL;

const IGNORED_SPECIFICS = ["Pode montar a rota pra mim", "Já sei quais lugares quero visitar"];
const BROAD_OR_EMPTY_DESTINATIONS = new Set([
  "",
  "destino a definir",
  "nova viagem",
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
]);

function isBroadOrEmpty(value: string): boolean {
  const norm = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
  return !norm || BROAD_OR_EMPTY_DESTINATIONS.has(norm);
}

export function researchPlaces(
  profile: Record<string, unknown>,
  fallbackDestination?: string,
  latestUserMessage?: string,
): string[] {
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const route = str(profile["route_choice"]);
  const specifics = str(profile["destination_specifics"]);
  const dest = str(profile["destination"]) || (fallbackDestination ?? "").trim();
  const raw =
    route ||
    (IGNORED_SPECIFICS.includes(specifics) ? "" : specifics) ||
    (isBroadOrEmpty(dest) ? "" : dest);

  const fromProfile = raw
    .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
    .map((c) => c.trim())
    .filter((c) => Boolean(c) && !isBroadOrEmpty(c))
    .slice(0, 3);

  if (fromProfile.length > 0) return fromProfile;

  // Se o destino inicial era amplo (ex.: "Europa") e o usuário acabou de dizer
  // as cidades na mensagem atual (curta e direta, ex.: "Roma e Florença"),
  // aproveita essa resposta para disparar a pesquisa web na hora certa.
  const msg = (latestUserMessage ?? "").trim();
  if (
    msg.length >= 3 &&
    msg.length <= 90 &&
    !msg.startsWith("Aqui está o meu perfil de viagem:") &&
    !/^(sim|n[aã]o|ok|pode|quero|prefiro|tanto faz)\b/i.test(msg)
  ) {
    const candidates = msg
      .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
      .map((c) => c.replace(/[.!?]+$/, "").trim())
      .filter((c) => c.length >= 3 && c.length <= 40 && !isBroadOrEmpty(c))
      .slice(0, 3);
    if (candidates.length > 0) return candidates;
  }

  return [];
}

export type ResearchContext = {
  origin?: string;
  when?: string;
  budget?: string;
  serviceType?: string;
};

export async function researchDestination(
  aiKey: string,
  places: string[],
  ctx: ResearchContext = {},
): Promise<string | null> {
  if (places.length === 0) return null;
  const today = new Date().toISOString().slice(0, 10);
  const onlyTours = ctx.serviceType && ctx.serviceType !== "Viagem Completa";
  const originLine = !onlyTours && ctx.origin ? `Origem do viajante: ${ctx.origin}. ` : "";
  const budgetLine = ctx.budget ? `Estilo/orçamento: ${ctx.budget}. ` : "";

  const pricingRequest = onlyTours
    ? `- PREÇOS ATUAIS DE PASSEIOS (em R$): valores atuais de ingressos/tours das principais atrações de ${places.join(", ")}.`
    : `- PREÇOS REAIS ATUAIS (em R$, pesquisados hoje na web):
  1. Passagem ida e volta (${ctx.origin || "Brasil"} -> ${places[0]}) para o período (${ctx.when || "próximos meses"}): faixa real encontrada hoje por pessoa.
  2. Hospedagem em ${places.join(", ")} compatível com perfil "${ctx.budget || "Moderado"}": cite 2 ou 3 hotéis/pousadas reais bem avaliados com a diária aproximada atual em R$.
  3. Ingressos/passeios principais de ${places.join(", ")}: valores atuais em R$ (ou moeda local convertida para R$).`;

  const prompt = `Hoje é ${today}. Pesquise na web informações REAIS e ATUAIS para quem vai visitar: ${places.join(", ")}. ${originLine}Período da viagem: ${ctx.when || "não definido"}. ${budgetLine}
Responda em português do Brasil, de forma enxuta e objetiva (máximo 12 tópicos curtos), cobrindo:
${pricingRequest}
- AVISOS DO DESTINO: atrações fechadas ou em obras, eventos/festivais no período, dias/horários que pegam turistas de surpresa, taxas turísticas/regras novas e o que exige reserva antecipada.
Só inclua dados encontrados com confiança. Se não achar nada relevante, responda apenas SEM_INFO.`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": aiKey },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      console.error(`researchDestination: HTTP ${res.status}`);
      return null;
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = (json.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text || /^SEM_INFO$/i.test(text)) return null;
    return text.slice(0, 3500);
  } catch (error) {
    console.error("researchDestination: erro", error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
