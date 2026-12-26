import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GEMINI_CHAT_URL, GEMINI_MODEL } from "@/lib/ai-config";
import { fetchWithDeadline } from "@/lib/deadline";
import { DATES_UNKNOWN, INTAKE_QUESTIONS, type Answers } from "@/lib/intake";
import { parseDateRange } from "@/lib/text-dates";

// Campos que o modo "conte com suas palavras" tenta preencher de uma vez só,
// a partir de uma frase livre (ex.: "lua de mel de 5 dias em Paris, orcamento
// alto, focada em gastronomia"). As opcoes validas de cada campo vem direto
// de INTAKE_QUESTIONS (fonte unica), assim os chips de ideia pronta e o modo
// texto livre nunca ficam com listas de opcoes diferentes por engano.
function optionsFor(id: string): string[] {
  return INTAKE_QUESTIONS.find((q) => q.id === id)?.options ?? [];
}

const ALLOWED_VALUES: Record<string, string[]> = {
  service_type: optionsFor("service_type"),
  travelers: optionsFor("travelers"),
  budget: optionsFor("budget"),
  interests: optionsFor("interests"),
  travel_month: optionsFor("travel_month"),
};

const FREE_TEXT_FIELDS = ["origin", "destination", "trip_duration", "budget_per_person"];

// Se a IA não responder nesse prazo, seguimos com o que as regras simples pegaram.
const PARSE_DEADLINE_MS = 12_000;

export type QuickStartAnswers = Partial<Answers>;

// So aceita de volta exatamente os valores que ja existem nas opcoes reais
// do intake (ou texto livre nos poucos campos que sao texto livre) -- nunca
// confia cegamente no JSON que a IA devolveu. Mesmo principio de seguranca
// ja usado pros links de afiliado (ALLOWED_LINK_DOMAINS em itinerary.ts):
// nunca deixar a IA inventar um valor fora de uma lista fechada conhecida.
function sanitize(raw: unknown): QuickStartAnswers {
  if (!raw || typeof raw !== "object") return {};
  const result: QuickStartAnswers = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (FREE_TEXT_FIELDS.includes(key) && typeof value === "string" && value.trim()) {
      result[key] = value.trim().slice(0, 120);
      continue;
    }
    const allowed = ALLOWED_VALUES[key];
    if (!allowed || allowed.length === 0) continue;
    if (key === "interests" && Array.isArray(value)) {
      const filtered = value.filter(
        (v): v is string => typeof v === "string" && allowed.includes(v),
      );
      if (filtered.length > 0) result[key] = filtered;
      continue;
    }
    if (typeof value === "string" && allowed.includes(value)) {
      result[key] = value;
    }
  }
  return result;
}

// Plano B deterministico: pega o que da pra identificar so com regras simples
// (duracao, companhia, tipo de servico). Serve de base quando a IA falha ou
// omite campos, e a resposta da IA (quando valida) sobrescreve por cima.
function heuristicParse(text: string): QuickStartAnswers {
  const result: QuickStartAnswers = {};
  const t = text.toLowerCase();
  const dur = /(\d+)\s*(dias?|noites?|semanas?)/.exec(t);
  if (dur) result["trip_duration"] = `${dur[1]} ${dur[2]}`;
  const plain = t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const month = (ALLOWED_VALUES["travel_month"] ?? []).find((m) => {
    const name = m
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    return name !== "ainda nao sei" && new RegExp(`\\b${name}\\b`).test(plain);
  });
  if (month) result["travel_month"] = month;
  const money = /(?:r\$\s*)?(\d+(?:[.,]\d+)?)\s*(mil)\b|r\$\s*(\d[\d.]*)/.exec(t);
  if (money) {
    const value = money[2]
      ? Number(money[1]!.replace(",", ".")) * 1000
      : Number((money[3] ?? "").replace(/\./g, ""));
    if (Number.isFinite(value) && value >= 100) {
      result["budget_per_person"] = `Até R$ ${Math.round(value).toLocaleString("pt-BR")}`;
    }
  }
  const from =
    /(?:saindo|partindo|sa[ií]da) d[eoa]s? ([A-ZÀ-Ú][\wÀ-ú]*(?: (?:d[eoa]s? )?[A-ZÀ-Ú][\wÀ-ú]*)*)/.exec(
      text,
    );
  if (from) result["origin"] = from[1]!;
  const travelers = ALLOWED_VALUES["travelers"] ?? [];
  const pick = (v: string) => (travelers.includes(v) ? v : undefined);
  if (/crian[cç]|filh|fam[ií]lia/.test(t)) {
    const v = pick("Família");
    if (v) result["travelers"] = v;
  } else if (/casal|lua de mel|namorad|marido|espos/.test(t)) {
    const v = pick("Em casal");
    if (v) result["travelers"] = v;
  } else if (/amigos|amigas|galera/.test(t)) {
    const v = pick("Amigos");
    if (v) result["travelers"] = v;
  } else if (/sozinh|solo/.test(t)) {
    const v = pick("Sozinho(a)");
    if (v) result["travelers"] = v;
  }
  const services = ALLOWED_VALUES["service_type"] ?? [];
  if (
    /s[oó] (os )?passeios|apenas passeios|somente passeios|s[oó] roteiro|apenas roteiro/.test(t)
  ) {
    const v = services.find((x) => x === "Apenas Passeios");
    if (v) result["service_type"] = v;
  } else if (/voo|passagem|hospedagem|hotel|viagem completa/.test(t)) {
    const v = services.find((x) => x === "Viagem Completa");
    if (v) result["service_type"] = v;
  }
  return result;
}

// Datas exatas no texto valem mais que mês e duração. Sem elas, quem disse o mês
// e a duração já respondeu "quando": não precisa abrir o calendário.
function withDates(answers: QuickStartAnswers, text: string): QuickStartAnswers {
  const range = parseDateRange(text);
  if (range) {
    const { travel_month: _month, trip_duration: _duration, ...rest } = answers;
    return { ...rest, dates: range };
  }
  if (!answers["travel_month"] || !answers["trip_duration"]) return answers;
  return { ...answers, dates: DATES_UNKNOWN };
}

// Interpreta uma descricao livre de viagem e devolve so os campos que a IA
// conseguiu identificar com confianca -- nunca lanca erro pro chamador (uma
// falha aqui e so "nao preencheu nada", nunca deve travar o intake normal).
export const parseQuickStart = createServerFn({ method: "POST" })
  // Funcao publica (o intake roda antes do login): o limite de tamanho evita
  // que alguem use o texto livre para gastar a chave do Gemini.
  .inputValidator((input: unknown) => z.object({ text: z.string().max(600) }).parse(input))
  .handler(async ({ data }): Promise<QuickStartAnswers> => {
    const aiKey = process.env["GEMINI_API_KEY"];
    const text = data.text.trim();
    if (!text) return {};
    const base = withDates(heuristicParse(text), text);
    if (!aiKey) return base;

    const [{ getRequest }, { checkRateLimit, clientKeyFromRequest }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/lib/rate-limit.server"),
    ]);
    if (!checkRateLimit(`quickstart:${clientKeyFromRequest(getRequest())}`, 15, 60_000)) {
      return base;
    }

    // Interpola as opcoes REAIS de cada campo (as mesmas de INTAKE_QUESTIONS)
    // direto no prompt, em vez de reescreve-las a mao aqui -- assim nunca
    // existe risco de a instrucao pedir um valor (ex.: sem acento) que depois
    // o sanitize() rejeita por nao bater com a lista oficial (com acento).
    const quoted = (values: string[]) => values.map((v) => `"${v}"`).join(", ");
    const prompt = `Extraia dessa descricao de viagem os campos que puder identificar com confianca, e devolva SOMENTE um JSON valido (sem markdown, sem comentario), com estas chaves opcionais:
- "service_type": um destes valores exatos: ${quoted(ALLOWED_VALUES["service_type"] ?? [])}
- "origin": cidade de origem, texto livre (so se mencionada)
- "destination": destino, texto livre
- "trip_duration": duracao aproximada, texto livre (ex.: "5 dias")
- "travelers": um destes valores exatos: ${quoted(ALLOWED_VALUES["travelers"] ?? [])}
- "budget_per_person": orcamento por pessoa em reais, texto curto (ex.: "Até R$ 5.000"), so se a pessoa citou um valor
- "travel_month": um destes valores exatos: ${quoted(ALLOWED_VALUES["travel_month"] ?? [])}
- "budget": um destes valores exatos: ${quoted(ALLOWED_VALUES["budget"] ?? [])}
- "interests": lista com um ou mais destes valores exatos: ${quoted(ALLOWED_VALUES["interests"] ?? [])}

Omita qualquer campo que nao conseguir inferir com confianca da descricao. Nunca invente um valor fora das opcoes listadas -- copie o valor EXATAMENTE como aparece acima, com acentos e tudo.

Descricao: "${text}"`;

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
            max_tokens: 2048,
            reasoning_effort: "low",
          }),
        },
        { totalMs: PARSE_DEADLINE_MS },
      );
      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        console.error(
          `parseQuickStart: Gemini respondeu HTTP ${res.status}: ${bodyText.slice(0, 300)}`,
        );
        return base;
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content ?? "";
      const match = /\{[\s\S]*\}/.exec(content);
      if (!match) {
        console.error(`parseQuickStart: resposta sem JSON: ${content.slice(0, 200)}`);
        return base;
      }
      const parsed = JSON.parse(match[0]) as unknown;
      return withDates({ ...base, ...sanitize(parsed) }, text);
    } catch (error) {
      console.error("parseQuickStart: erro inesperado", error);
      return base;
    }
  });
