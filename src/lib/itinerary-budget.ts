import type { Itinerary } from "@/lib/itinerary";

export type BudgetCategoryEstimate = {
  label: string;
  note: string;
  min: number;
  max: number;
};

export type ItineraryBudgetSummary = {
  categories: BudgetCategoryEstimate[];
  nightsEstimated: number;
};

function parseBrlAmount(raw: string): number | null {
  const cleaned = raw.trim().replace(/\./g, "").replace(",", ".");
  const val = Number(cleaned);
  return Number.isFinite(val) && val > 0 && val < 500_000 ? val : null;
}

/**
 * Extrai valores em R$ mencionados num bloco de texto (lidando com faixas como
 * "R$ 800 a R$ 1.200" ou valores unitários como "~R$ 950").
 */
function extractAmountsFromLine(
  line: string,
): { min: number; max: number; perNight: boolean; total: boolean } | null {
  const perNight = /\/\s*noite|por\s+noite|di[aá]ria/i.test(line);
  // "para 2 noites", "total", "estadia": o valor já é o total da estadia
  const total = !perNight && /(?:para|por|de)\s+\d+\s+noites?|\btotal\b|estadia/i.test(line);

  const rangeMatch =
    /R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+)\s*(?:a|at[eé]|-)\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+)/i.exec(
      line,
    );
  if (rangeMatch) {
    const a = parseBrlAmount(rangeMatch[1] ?? "");
    const b = parseBrlAmount(rangeMatch[2] ?? "");
    if (a && b) {
      return { min: Math.min(a, b), max: Math.max(a, b), perNight, total };
    }
  }

  const matches = Array.from(line.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?|\d+)/gi))
    .map((m) => parseBrlAmount(m[1] ?? ""))
    .filter((v): v is number => v !== null);

  if (matches.length === 0) return null;
  return {
    min: Math.min(...matches),
    max: Math.max(...matches),
    perNight,
    total,
  };
}

export function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

/**
 * Deriva um resumo visual de investimento estimado a partir dos valores em R$
 * presentes no roteiro (diárias de hospedagem, atividades/transporte do dia a
 * dia e seguro/essencial). Só retorna categorias que realmente têm valores no
 * texto, nunca inventa números.
 */
export function estimateItineraryBudget(itinerary: Itinerary): ItineraryBudgetSummary | null {
  const nightsEstimated = Math.max(1, itinerary.dias.length > 1 ? itinerary.dias.length - 1 : 1);
  const categories: BudgetCategoryEstimate[] = [];

  // 1. Hospedagem (pega a faixa das opções sugeridas e multiplica pelas noites quando for diária)
  if (itinerary.hospedagem) {
    const lines = itinerary.hospedagem
      .split("\n")
      .map((l) => extractAmountsFromLine(l))
      .filter((x): x is NonNullable<typeof x> => x !== null && x.max >= 80);

    if (lines.length > 0) {
      const nightlyMins = lines.map((l) =>
        !l.perNight && (l.total || l.max > 4500) ? l.min / nightsEstimated : l.min,
      );
      const nightlyMaxs = lines.map((l) =>
        !l.perNight && (l.total || l.max > 4500) ? l.max / nightsEstimated : l.max,
      );
      const minTotal = Math.round(Math.min(...nightlyMins) * nightsEstimated);
      const maxTotal = Math.round(Math.max(...nightlyMaxs) * nightsEstimated);
      if (minTotal > 0) {
        categories.push({
          label: "Hospedagem",
          note: `Estimativa para ~${nightsEstimated} ${nightsEstimated === 1 ? "noite" : "noites"} entre as opções sugeridas`,
          min: minTotal,
          max: Math.max(minTotal, maxTotal),
        });
      }
    }
  }

  // 2. Transporte, passeios e refeições citados no Dia a Dia
  let transportMin = 0;
  let transportMax = 0;
  let experiencesMin = 0;
  let experiencesMax = 0;

  for (const day of itinerary.dias) {
    for (const act of day.activities) {
      const parsed = extractAmountsFromLine(act.text);
      if (!parsed) continue;
      if (act.kind === "voo" || act.kind === "transporte") {
        transportMin += parsed.min;
        transportMax += parsed.max;
      } else {
        experiencesMin += parsed.min;
        experiencesMax += parsed.max;
      }
    }
  }

  if (transportMax > 0) {
    categories.push({
      label: "Voos e deslocamentos citados",
      note: "Trechos com valores estimados no roteiro dia a dia",
      min: Math.round(transportMin),
      max: Math.round(transportMax),
    });
  }

  if (experiencesMax > 0) {
    categories.push({
      label: "Passeios e experiências citados",
      note: "Ingressos e atividades com referência de valor no dia a dia",
      min: Math.round(experiencesMin),
      max: Math.round(experiencesMax),
    });
  }

  // 3. Restaurantes (média por refeição citada quando presente)
  if (itinerary.restaurantes) {
    const restLines = itinerary.restaurantes
      .split("\n")
      .map((l) => extractAmountsFromLine(l))
      .filter((x): x is NonNullable<typeof x> => x !== null && x.max >= 20 && x.max <= 3500);
    if (restLines.length > 0) {
      const minMeal = Math.round(Math.min(...restLines.map((r) => r.min)));
      const maxMeal = Math.round(Math.max(...restLines.map((r) => r.max)));
      categories.push({
        label: "Faixa nos restaurantes sugeridos",
        note: "Referência por refeição ou pessoa nos lugares listados",
        min: minMeal,
        max: maxMeal,
      });
    }
  }

  if (categories.length === 0) return null;
  return { categories, nightsEstimated };
}
