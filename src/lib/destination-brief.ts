import type { Itinerary } from "@/lib/itinerary";

export type DestinationBrief = {
  climate: string;
  currency: string;
  power: string;
  timezone: string;
};

type CountryProfile = {
  match: RegExp;
  hemisphere: "north" | "south" | "tropical";
  currency: string;
  power: string;
  timezone: string;
  climateDefault: string;
};

const COUNTRY_PROFILES: CountryProfile[] = [
  {
    match: /\b(portugal|lisboa|porto|algarve|sintra|coimbra|cascais|madeira|a[cç]ores)\b/i,
    hemisphere: "north",
    currency: "Euro (€) · Cartão global e contactless",
    power: "Tipo C e F · 230V",
    timezone: "+3h a +4h de Brasília",
    climateDefault: "Mediterrâneo ameno com boa luminosidade quase o ano todo",
  },
  {
    match: /\b(reino unido|inglaterra|londres|esc[oó]cia|edimburgo|irlanda|dublin)\b/i,
    hemisphere: "north",
    currency: "Libra (£) · Pagamento por aproximação universal",
    power: "Tipo G (3 pinos retangulares) · 230V",
    timezone: "+3h a +4h de Brasília",
    climateDefault: "Temperado oceânico: leve sempre uma camada impermeável",
  },
  {
    match: /\b(su[ií][cç]a|zurique|genebra|lucerna|interlaken|zermatt)\b/i,
    hemisphere: "north",
    currency: "Franco Suíço (CHF) · Cartão aceito em toda parte",
    power: "Tipo J e C · 230V",
    timezone: "+4h a +5h de Brasília",
    climateDefault: "Alpino: verões frescos e invernos com neve nas montanhas",
  },
  {
    match:
      /\b(it[aá]lia|roma|floren[cç]a|veneza|mil[aã]o|amalfi|capri|positano|toscana|sic[ií]lia|n[aá]poles|espanha|madri|barcelona|sevilha|fran[cç]a|paris|proven[cç]a|nice|alemanha|berlim|munique|holanda|amsterd[aã]|[aá]ustria|viena|b[eé]lgica|bruxelas|gr[eé]cia|atenas|santorini|mykonos|cro[aá]cia|europa)\b/i,
    hemisphere: "north",
    currency: "Euro (€) · Cartão global + pequena reserva em espécie",
    power: "Tipo C e F (2 pinos redondos) · 230V",
    timezone: "+4h a +5h de Brasília",
    climateDefault: "Estações bem definidas: primavera e outono têm clima ameno",
  },
  {
    match:
      /\b(estados unidos|eua|orlando|miami|nova york|new york|california|los angeles|san francisco|las vegas|chicago|boston|hava[ií])\b/i,
    hemisphere: "north",
    currency: "Dólar (US$) · Cartão global e carteira digital",
    power: "Tipo A e B (pinos chatos) · 120V",
    timezone: "-1h a -5h de Brasília (conforme a costa)",
    climateDefault: "Varia por estado: Flórida quente e úmida; norte com inverno frio",
  },
  {
    match: /\b(canad[aá]|toronto|vancouver|montreal|quebec|banff)\b/i,
    hemisphere: "north",
    currency: "Dólar Canadense (CAD) · Cartões amplamente aceitos",
    power: "Tipo A e B · 120V",
    timezone: "-1h a -5h de Brasília",
    climateDefault: "Verões agradáveis (jun a set) e invernos rigorosos com neve",
  },
  {
    match: /\b(jap[aã]o|t[oó]quio|tokyo|kyoto|quioto|osaka|hakone|hiroshima)\b/i,
    hemisphere: "north",
    currency: "Iene (¥) · Cartão IC (Suica) + espécie para templos",
    power: "Tipo A e B (pinos chatos) · 100V",
    timezone: "+12h de Brasília",
    climateDefault: "Primavera (cerejeiras) e outono amenos; verão quente e úmido",
  },
  {
    match: /\b(tail[aâ]ndia|bangkok|phuket|krabi|chiang mai|phi phi|bali|indon[eé]sia)\b/i,
    hemisphere: "tropical",
    currency: "Moeda local + Dólar/Cartão global para câmbio",
    power: "Tipo C e F (230V em Bali; A/B/C 220V na Tailândia)",
    timezone: "+10h a +11h de Brasília",
    climateDefault: "Tropical quente o ano inteiro (26°C a 33°C)",
  },
  {
    match: /\b(argentina|buenos aires|mendoza|bariloche|ushuaia|el calafate)\b/i,
    hemisphere: "south",
    currency: "Peso Argentino (ARS) · Cartão internacional e câmbio local",
    power: "Tipo I e C · 220V",
    timezone: "Mesmo horário de Brasília (BRT)",
    climateDefault: "Quatro estações marcadas: frio no inverno austral (jun a ago)",
  },
  {
    match: /\b(chile|santiago|atacama|patag[oô]nia|torres del paine|pucon|valpara[ií]so)\b/i,
    hemisphere: "south",
    currency: "Peso Chileno (CLP) · Cartões aceitos até em vilarejos",
    power: "Tipo C e L (compatível com 2 pinos redondos) · 220V",
    timezone: "Mesmo fuso ou -1h de Brasília",
    climateDefault: "Amplitude térmica alta no deserto e serras: vista-se em camadas",
  },
  {
    match: /\b(uruguai|montevid[eé]u|punta del este|colonia del sacramento)\b/i,
    hemisphere: "south",
    currency: "Peso Uruguaio (UYU) · Isenção parcial de IVA no cartão estrangeiro",
    power: "Tipo C, F e L · 220V",
    timezone: "Mesmo horário de Brasília (BRT)",
    climateDefault: "Verão praiano (dez a mar) e inverno fresco e charmoso",
  },
  {
    match:
      /\b(caribe|canc[uú]n|tulum|punta cana|cap cana|cura[cç]ao|aruba|san andr[eé]s|cartagena|bar[uú]|los roques)\b/i,
    hemisphere: "tropical",
    currency: "Moeda local e Dólar (US$) · Cartão global aceito",
    power: "Tipo A e B · 110V a 127V",
    timezone: "-1h a -2h de Brasília",
    climateDefault: "Sol e mar morno o ano todo (26°C a 31°C)",
  },
  {
    match:
      /\b(nordeste|bahia|salvador|praia do forte|trancoso|porto seguro|morro de s[aã]o paulo|alagoas|macei[oó]|maragogi|milagres|pernambuco|recife|porto de galinhas|noronha|cear[aá]|fortaleza|jericoacoara|rio grande do norte|natal|pipa|maranh[aã]o|len[cç][oó]is)\b/i,
    hemisphere: "tropical",
    currency: "Real (R$) · Pix e cartões amplamente aceitos",
    power: "Tipo N (padrão brasileiro) · 220V na maior parte do Nordeste (127V em Salvador)",
    timezone: "Mesmo horário de Brasília (Noronha: +1h)",
    climateDefault: "Calor litorâneo o ano todo (25°C a 31°C) com brisa constante",
  },
  {
    match:
      /\b(gramado|canela|serra ga[uú]cha|bento gon[cç]alves|cambara|aparados|florian[oó]polis|santa catarina|curitiba|campos do jord[aã]o|monte verde|mantiqueira|paraty|ilhabela|rio de janeiro|b[uú]zios|arraial|s[aã]o paulo|minas|tiradentes|ouro preto|chapada|bonito|pantanal|amaz[oô]nia|manaus|jalap[aã]o|brasil)\b/i,
    hemisphere: "south",
    currency: "Real (R$) · Pix e cartões amplamente aceitos",
    power: "Tipo N (padrão brasileiro) · 127V ou 220V conforme o estado",
    timezone: "Horário de Brasília (BRT · -1h no Pantanal/Amazônia)",
    climateDefault: "Clima agradável; serras pedem agasalho à noite mesmo fora do inverno",
  },
];

const MONTH_NAMES: Record<number, string> = {
  1: "Janeiro",
  2: "Fevereiro",
  3: "Março",
  4: "Abril",
  5: "Maio",
  6: "Junho",
  7: "Julho",
  8: "Agosto",
  9: "Setembro",
  10: "Outubro",
  11: "Novembro",
  12: "Dezembro",
};

function detectMonthFromDates(rawDates: unknown, rawText: string): number | null {
  const source = `${typeof rawDates === "string" ? rawDates : JSON.stringify(rawDates ?? "")} ${rawText.slice(0, 1200)}`;
  const isoMatch = /\b20\d{2}-(0[1-9]|1[0-2])-\d{2}\b/.exec(source);
  if (isoMatch?.[1]) return Number.parseInt(isoMatch[1], 10);

  const brMatch = /\b\d{1,2}\/(0?[1-9]|1[0-2])(?:\/20\d{2})?\b/.exec(source);
  if (brMatch?.[1]) return Number.parseInt(brMatch[1], 10);

  const lower = source.toLowerCase();
  const words: Array<[RegExp, number]> = [
    [/\bjaneiro\b/, 1],
    [/\bfevereiro\b/, 2],
    [/\bmar[cç]o\b/, 3],
    [/\babril\b/, 4],
    [/\bmaio\b/, 5],
    [/\bjunho\b/, 6],
    [/\bjulho\b/, 7],
    [/\bagosto\b/, 8],
    [/\bsetembro\b/, 9],
    [/\boutubro\b/, 10],
    [/\bnovembro\b/, 11],
    [/\bdezembro\b/, 12],
  ];
  for (const [re, m] of words) {
    if (re.test(lower)) return m;
  }
  return null;
}

function climateForMonth(
  month: number | null,
  hemisphere: CountryProfile["hemisphere"],
  fallback: string,
): string {
  if (!month) return fallback;
  const label = MONTH_NAMES[month] ?? "";
  if (hemisphere === "tropical") {
    if ([12, 1, 2, 3].includes(month)) {
      return `${label} · Verão quente e ensolarado (26°C a 32°C), ótimo para mar e piscinas naturais`;
    }
    if ([4, 5, 6, 7].includes(month)) {
      return `${label} · Calor ameno (24°C a 29°C), podendo ter pancadas rápidas passageiras`;
    }
    return `${label} · Tempo firme, sol forte e ventos agradáveis (25°C a 30°C)`;
  }

  if (hemisphere === "north") {
    if ([12, 1, 2].includes(month)) {
      return `${label} · Inverno (2°C a 12°C): dias curtos, casaco térmico e charme de baixa temporada`;
    }
    if ([3, 4, 5].includes(month)) {
      return `${label} · Primavera amena (13°C a 22°C): flores, luz bonita e cidades agradáveis a pé`;
    }
    if ([6, 7, 8].includes(month)) {
      return `${label} · Verão (22°C a 32°C): dias longos até tarde e alta vibração ao ar livre`;
    }
    return `${label} · Outono (12°C a 21°C): temperaturas confortáveis e tons dourados`;
  }

  // Hemisfério Sul
  if ([12, 1, 2].includes(month)) {
    return `${label} · Verão (20°C a 31°C): dias quentes e noites agradáveis`;
  }
  if ([6, 7, 8].includes(month)) {
    return `${label} · Inverno (6°C a 18°C): friozinho charmoso, ideal para camadas e gastronomia`;
  }
  if ([3, 4, 5].includes(month)) {
    return `${label} · Outono ameno (14°C a 24°C): clima equilibrado e ótimo para passeios`;
  }
  return `${label} · Primavera (15°C a 26°C): dias floridos e temperaturas amenas`;
}

function cleanSnippet(value: string): string {
  return value
    .replace(/\*\*/g, "")
    .replace(/[—–]/g, "·")
    .replace(/^[-*•:\s]+/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function extractLineByKeyword(essencial: string, pattern: RegExp, maxLen = 78): string | null {
  for (const rawLine of essencial.split("\n")) {
    const line = rawLine.trim();
    if (!line || !pattern.test(line)) continue;
    const afterColon = line.includes(":") ? line.slice(line.indexOf(":") + 1) : line;
    const cleaned = cleanSnippet(afterColon);
    if (cleaned.length >= 4) {
      if (cleaned.length <= maxLen) return cleaned;
      const firstSentence = cleaned.split(/[.;]/)[0]?.trim() ?? "";
      if (firstSentence.length >= 4 && firstSentence.length <= maxLen) return firstSentence;
      return `${cleaned.slice(0, maxLen - 1).trim()}…`;
    }
  }
  return null;
}

export function buildDestinationBrief(
  destination: string | undefined,
  itinerary: Itinerary,
  rawDates?: unknown,
): DestinationBrief {
  const haystack = `${destination ?? ""} ${itinerary.hospedagem.slice(0, 600)} ${itinerary.dias
    .slice(0, 3)
    .map((d) => d.title)
    .join(" ")}`;

  const matched =
    COUNTRY_PROFILES.find((p) => p.match.test(haystack)) ??
    COUNTRY_PROFILES[COUNTRY_PROFILES.length - 1]!;

  const month = detectMonthFromDates(rawDates, itinerary.raw);
  const climate = climateForMonth(month, matched.hemisphere, matched.climateDefault);

  const extractedPower = extractLineByKeyword(
    itinerary.essencial,
    /\b(voltagem|tomada|plugue)\b/i,
    68,
  );
  const extractedTz = extractLineByKeyword(itinerary.essencial, /\b(fuso|hor[aá]rio)\b/i, 68);
  const extractedCurrency = extractLineByKeyword(
    itinerary.essencial,
    /\b(moeda|dinheiro|c[aâ]mbio)\b/i,
    72,
  );

  return {
    climate,
    currency: extractedCurrency ?? matched.currency,
    power: extractedPower ?? matched.power,
    timezone: extractedTz ?? matched.timezone,
  };
}
