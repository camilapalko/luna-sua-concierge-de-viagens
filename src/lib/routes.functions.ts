import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { fetchWithDeadline } from "@/lib/deadline";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/ai-config";

// Sugere 3 rotas (1 a 3 cidades cada) quando o destino e amplo (pais, regiao,
// continente). `status` diz o que a tela faz:
//   ok          mostra as rotas
//   single      o destino ja e uma cidade so, segue sem perguntar
//   unavailable a IA falhou ou demorou: a pessoa escreve ou deixa a Luna decidir
// Nunca lanca erro.
export type RouteSuggestions = { routes: string[]; status: "ok" | "single" | "unavailable" };
const NO_ROUTES: RouteSuggestions = { routes: [], status: "unavailable" };
export const suggestRoutes = createServerFn({ method: "POST" })
  // Funcao publica (o intake roda antes do login): valida e limita o tamanho.
  .inputValidator((input: unknown) =>
    z
      .object({
        destination: z.string().max(120),
        duration: z.string().max(60).optional(),
        interests: z.array(z.string().max(60)).max(8).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<RouteSuggestions> => {
    const aiKey = process.env["GEMINI_API_KEY"];
    const destination = data.destination.trim().slice(0, 120);
    if (!aiKey || !destination) return NO_ROUTES;

    const [{ getRequest }, { checkRateLimit, clientKeyFromRequest }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/lib/rate-limit.server"),
    ]);
    if (!checkRateLimit(`routes:${clientKeyFromRequest(getRequest())}`, 20, 60_000)) {
      return NO_ROUTES;
    }
    const duration = (data.duration ?? "").slice(0, 60) || "nao informada";
    const interests = (data.interests ?? []).slice(0, 8).join(", ") || "variados";
    const prompt = `Destino da viagem: "${destination}". Duracao: ${duration}. Interesses: ${interests}.
Se o destino for UMA unica cidade ou local especifico, responda exatamente {"broad":false,"routes":[]}.
Se for um pais, regiao ou continente, responda {"broad":true,"routes":[...]} com 3 opcoes de rota realistas para essa duracao, cada uma com 1 a 3 cidades proximas entre si, escritas assim: "Lisboa + Sintra" ou "Roma + Florenca + Veneza". Varie as opcoes (uma mais enxuta, uma mais completa, uma diferente). Responda SOMENTE o JSON, sem markdown.`;
    try {
      const res = await fetchWithDeadline(
        GEMINI_CHAT_URL,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${aiKey}` },
          body: JSON.stringify({
            model: GEMINI_MODEL,
            messages: [{ role: "user", content: prompt }],
            stream: false,
            max_tokens: 1024,
            reasoning_effort: "low",
          }),
        },
        { totalMs: 30_000 },
      );
      if (!res.ok) {
        console.error(`suggestRoutes: HTTP ${res.status}`);
        return NO_ROUTES;
      }
      const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = json.choices?.[0]?.message?.content ?? "";
      const match = /\{[\s\S]*\}/.exec(content);
      if (!match) return NO_ROUTES;
      const parsed = JSON.parse(match[0]) as { broad?: unknown; routes?: unknown };
      if (parsed.broad === false) return { routes: [], status: "single" };
      if (!Array.isArray(parsed.routes)) return NO_ROUTES;
      const routes = parsed.routes
        .filter((r): r is string => typeof r === "string" && r.trim().length > 0)
        .map((r) => r.trim().slice(0, 80))
        .slice(0, 3);
      return routes.length > 0 ? { routes, status: "ok" } : NO_ROUTES;
    } catch (error) {
      console.error("suggestRoutes: erro", error);
      return NO_ROUTES;
    }
  });
