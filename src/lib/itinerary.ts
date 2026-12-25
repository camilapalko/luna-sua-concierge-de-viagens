import { decorateAffiliateUrl } from "@/lib/affiliates";

export const ITINERARY_MARKER = "# 🌟 SEU ROTEIRO COMPLETO";

export type ItineraryActivity = {
  kind: "voo" | "refeicao" | "passeio" | "transporte" | "hospedagem" | "outro";
  text: string;
  places: string[];
};

export type ItineraryDay = {
  title: string;
  activities: ItineraryActivity[];
};

export type Itinerary = {
  raw: string;
  documentacao: string;
  hospedagem: string;
  dias: ItineraryDay[];
  restaurantes: string;
  links: string;
  linksVoos: string;
  linksTransporte: string;
  linksHospedagem: string;
  linksPasseios: string;
  linksSeguro: string;
  linksChip: string;
  linksCambio: string;
  linksTransfer: string;
  checklist: string[];
  essencial: string;
  recomendacoes: string;
  dicas: string;
};

// Viagem "Apenas Passeios": a pessoa NÃO quer voos nem hospedagem pela Luna.
// O prompt já pede pra IA omitir essas partes, mas ela às vezes ignora —
// então esta função remove de forma determinística a seção "Hospedagem
// Sugerida" e os grupos "### Voos"/"### Hospedagem" dos links de reserva.
export function stripForToursOnly(content: string): string {
  const lines = content.split("\n");
  const out: string[] = [];
  let skipping: "section" | "group" | null = null;
  for (const line of lines) {
    const isH2 = /^##\s+/.test(line) && !/^###/.test(line);
    const isH3 = /^###\s+/.test(line);
    if (isH2) {
      skipping = normalize(line.replace(/^##\s+/, "")).includes("hospedagem sugerida")
        ? "section"
        : null;
      if (skipping) continue;
    } else if (isH3) {
      const title = normalize(line.replace(/^###\s+/, ""));
      if (title === "voos" || title === "hospedagem") {
        skipping = "group";
        continue;
      }
      if (skipping === "group") skipping = null;
    }
    if (skipping) continue;
    out.push(line);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

// Resposta que parece um fechamento de viagem (vários "Dia N" ou muitos valores
// em R$), mas não veio no formato oficial. O chat usa isso para oferecer
// "Gerar o roteiro de novo" em vez de deixar a pessoa sem saída.
export function looksLikeItineraryAttempt(text: string): boolean {
  const dayMatches = text.match(/(^|\n)\s*(#{1,4}\s*)?(\*\*)?\s*Dia\s+\d+/gi) ?? [];
  if (dayMatches.length >= 2) return true;
  const moneyCount = (text.match(/R\$\s?\d/g) ?? []).length;
  return /roteiro|viagem|itiner[áa]rio/i.test(text) && moneyCount >= 3;
}

export function isItineraryMessage(content: string): boolean {
  // Antes exigíamos que a mensagem começasse EXATAMENTE com o marcador. Só
  // que a Luna às vezes abre a resposta final com uma frase de transição
  // (ex.: "Você tem toda razão! Vamos detalhar tudo...") antes do roteiro
  // propriamente dito — isso fazia o roteiro nunca aparecer na aba "Viagem",
  // mesmo depois de completo no chat. Basta o marcador aparecer em algum
  // lugar da mensagem: o parseItinerary já ignora qualquer texto antes dele.
  return content.includes(ITINERARY_MARKER);
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z ]/gi, "")
    .trim()
    .toLowerCase();
}

function splitSections(content: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const parts = content.split(/^##\s+/m).slice(1);
  for (const part of parts) {
    const newline = part.indexOf("\n");
    const title = normalize(newline === -1 ? part : part.slice(0, newline));
    const body = newline === -1 ? "" : part.slice(newline + 1).trim();
    sections[title] = body;
  }
  return sections;
}

function pick(sections: Record<string, string>, keywords: string[]): string {
  const key = Object.keys(sections).find((k) => keywords.some((word) => k.includes(word)));
  return key ? (sections[key] ?? "") : "";
}

function pickAll(sections: Record<string, string>, keywords: string[]): string {
  return Object.keys(sections)
    .filter((k) => keywords.some((word) => k.includes(word)))
    .map((k) => sections[k] ?? "")
    .filter(Boolean)
    .join("\n\n");
}

function activityKind(line: string): ItineraryActivity["kind"] {
  const match = /\[(voo|refei[cç][aã]o|passeio|transporte|hospedagem)\]/i.exec(line);
  const value = normalize(match?.[1] ?? "");
  if (value === "voo") return "voo";
  if (value.startsWith("refei")) return "refeicao";
  if (value === "passeio") return "passeio";
  if (value === "transporte") return "transporte";
  if (value === "hospedagem") return "hospedagem";
  return "outro";
}

const GENERIC_BOLD_LABEL =
  /^(manh[aã]|tarde|noite|almo[cç]o|jantar|caf[eé]\s+da\s+manh[aã]|dia\s*\d+|op[cç][aã]o|dica|nota|importante|aten[cç][aã]o|hor[aá]rio|pre[cç]o|valor|custo|dura[cç][aã]o|transporte|deslocamento|check-?in|check-?out|chegada|partida|retorno|livre)$/i;

function extractBoldPlacesFromLine(line: string): string[] {
  const out: string[] = [];
  for (const m of line.matchAll(/\*\*([^*]{3,65})\*\*/g)) {
    const candidate = (m[1] ?? "").replace(/[:.,;!?]+$/, "").trim();
    if (!candidate || GENERIC_BOLD_LABEL.test(candidate)) continue;
    if (/^R\$\s*\d|^\d{1,2}h\d{0,2}$/i.test(candidate)) continue;
    if (!out.includes(candidate)) out.push(candidate);
  }
  return out;
}

function parseDays(body: string): ItineraryDay[] {
  const chunks = body.split(/^###\s+/m).slice(1);
  return chunks.map((chunk) => {
    const newline = chunk.indexOf("\n");
    const title = (newline === -1 ? chunk : chunk.slice(0, newline)).trim();
    const rest = newline === -1 ? "" : chunk.slice(newline + 1);
    const activities = rest
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.startsWith("-") || line.startsWith("*"))
      .map((line) => {
        const kind = activityKind(line);
        const explicitPlaces = Array.from(line.matchAll(/\{\{\s*LOCAL\s*:\s*([^}]*?)\s*\}\}/gi))
          .map((m) => m[1]?.trim() ?? "")
          .filter(Boolean);
        // Se a IA esqueceu o {{LOCAL: ...}} em um passeio ou restaurante com
        // nome destacado em **negrito**, aproveita esse nome para montar a rota no mapa.
        const places =
          explicitPlaces.length > 0
            ? explicitPlaces
            : kind === "passeio" || kind === "refeicao"
              ? extractBoldPlacesFromLine(line).slice(0, 1)
              : [];
        const text = line
          .replace(/^[-*]\s*/, "")
          .replace(/\[(voo|refei[cç][aã]o|passeio|transporte|hospedagem)\]\s*/i, "")
          .replace(/\{\{\s*LOCAL\s*:\s*([^}]*?)\s*\}\}/gi, (_m, name: string) =>
            (name.split(",")[0] ?? "").trim(),
          )
          .replace(/\s+([.,;:!?])/g, "$1")
          .replace(/\s{2,}/g, " ")
          .trim();
        return { kind, text, places };
      })
      .filter((a) => a.text.length > 0);
    return { title, activities };
  });
}

function parseChecklist(body: string): string[] {
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^[-*]\s*(\[[ xX]\])?/.test(line))
    .map((line) => line.replace(/^[-*]\s*(\[[ xX]\])?\s*/, "").trim())
    .filter(Boolean);
}

// Divide o corpo da seção "Links para Reservas" pelos subtítulos de nível 3
// (### Voos, ### Hospedagem, ### Passeios), do mesmo jeito que parseDays faz
// para os dias do roteiro. Antes a separação por grupo era feita filtrando
// linhas por palavra-chave (ex.: /passeio|tour|ticket/i) — mas isso quebra
// sempre que o nome do provedor não contém uma dessas palavras (ex.:
// "GetYourGuide" não tem "tour" nem "passeio"), fazendo a aba correspondente
// mostrar só os títulos soltos, sem nenhum link. Separar por subtítulo real
// não depende do texto do link.
function splitSubsections(body: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const parts = body.split(/^###\s+/m).slice(1);
  for (const part of parts) {
    const newline = part.indexOf("\n");
    const title = normalize(newline === -1 ? part : part.slice(0, newline));
    const content = newline === -1 ? "" : part.slice(newline + 1).trim();
    sections[title] = content;
  }
  return sections;
}

export function parseItinerary(content: string): Itinerary {
  const sections = splitSections(content);
  const linkGroups = splitSubsections(pick(sections, ["links"]));
  return {
    raw: content,
    documentacao: pick(sections, ["documentacao", "requisitos"]),
    hospedagem: pick(sections, ["hospedagem"]),
    dias: parseDays(pick(sections, ["roteiro dia", "dia a dia"])),
    restaurantes: pick(sections, ["restaurante"]),
    links: pick(sections, ["links"]),
    linksVoos: pick(linkGroups, ["voo"]),
    linksTransporte: pickAll(linkGroups, ["voo", "onibus", "trem", "ferry", "barco", "carro"]),
    linksHospedagem: pick(linkGroups, ["hosped"]),
    linksPasseios: pick(linkGroups, ["passeio"]),
    linksSeguro: pick(linkGroups, ["seguro"]),
    linksChip: pick(linkGroups, ["chip", "internet", "esim"]),
    linksCambio: pick(linkGroups, ["cambio", "conta global", "moeda"]),
    linksTransfer: pickAll(linkGroups, ["transfer", "guarda", "bagagem", "mala"]),
    checklist: parseChecklist(pick(sections, ["checklist"])),
    essencial: pick(sections, ["essencial"]),
    recomendacoes: pick(sections, ["recomenda"]),
    dicas: pick(sections, ["dicas"]),
  };
}

// Domínios que a Luna tem autorização para usar nos links de "Links para
// Reservas" — ver a lista espelhada no prompt (src/lib/luna-prompt.ts) e no
// REFORMAT_INSTRUCTION (src/routes/api/chat.ts). Qualquer link fora dessa
// lista é sinal de que a IA inventou um link de empresa/agência específica
// em vez de usar os templates de busca genéricos combinados — algo que já
// aconteceu na prática (ex.: links pra sites de turismo regional que nem
// existem, ou pra home de uma companhia aérea sem nenhuma busca real).
const ALLOWED_LINK_DOMAINS = [
  "google.com",
  "skyscanner.com",
  "skyscanner.com.br",
  "clickbus.com.br",
  "buser.com.br",
  "rentcars.com",
  "rentcars.com.br",
  "discovercars.com",
  "booking.com",
  "vrbo.com",
  "kayak.com",
  "kayak.com.br",
  "passagenspromo.com.br",
  "vaidepromo.com.br",
  "omio.com",
  "omio.com.br",
  "tiqets.com",
  "wise.com",
  "nomadglobal.com",
  "getyourguide.com",
  "viator.com",
  "seguroviagem.srv.br",
  "segurospromo.com.br",
  "airalo.com",
  "holafly.com",
  "airhelp.com",
  "kiwitaxi.com",
  "welcomepickups.com",
  "radicalstorage.com",
  "bounce.com",
  "usebounce.com",
  "nannybag.com",
  "ferryhopper.com",
  "klook.com",
  "amazon.com.br",
  "amzn.to",
  "civitatis.com",
  // Redirecionadores oficiais dos programas de afiliados da Luna
  "stay22.com",
  "tp.media",
  "tpx.lt",
  "admitad.com",
  "pxf.io",
  "sjv.io",
  "prf.hn",
  "awin1.com",
];

export function isAllowedLinkUrl(rawUrl: string): boolean {
  let hostname: string;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    hostname = parsed.hostname.toLowerCase();
  } catch {
    return false;
  }
  return ALLOWED_LINK_DOMAINS.some(
    (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
  );
}

const ALLOWED_IMAGE_DOMAINS = ["supabase.co"];

export function isAllowedImageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_IMAGE_DOMAINS.some(
      (domain) => hostname === domain || hostname.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

// Sanitiza o markdown de um roteiro compartilhado publicamente (/roteiro/$token):
// remove imagens de domínios externos desconhecidos (evita pixels de rastreio)
// e transforma links fora da lista oficial em texto simples (evita phishing).
export function sanitizeSharedItinerary(content: string): string {
  return content
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (full, _alt: string, url: string) =>
      isAllowedImageUrl(url) ? full : "",
    )
    .replace(/(?<!!)\[([^\]]+)\]\(([^)\s]+)\)/g, (full, label: string, url: string) =>
      isAllowedLinkUrl(url) ? full : label,
    )
    .replace(/<https?:\/\/[^>\s]+>/gi, "");
}

// Confere se TODAS as URLs dentro da seção "Links para Reservas" pertencem
// à lista de domínios permitidos acima. Aceita subdomínios (ex.:
// "www.booking.com" e "pt.booking.com" contam como "booking.com") batendo
// pelo final do hostname.
export function hasOnlyAllowedLinkDomains(content: string): boolean {
  const sections = splitSections(content);
  const linksBody = pick(sections, ["links"]);
  if (!linksBody) return true;
  const links = extractLinks(linksBody);
  return links.every((link) => isAllowedLinkUrl(link.url));
}

// O marcador "# 🌟 SEU ROTEIRO COMPLETO" sozinho não garante roteiro pronto:
// a IA às vezes usa o cabeçalho certo mas inventa uma estrutura de seções
// diferente (ex.: "## 📅 Roteiro Detalhado" em vez de "Roteiro Dia a Dia") e
// omite seções obrigatórias. Esta função reusa os MESMOS critérios de busca
// por palavra-chave do parseItinerary para conferir que as seções exigidas
// existem de verdade — e que "Roteiro Dia a Dia" tem pelo menos um "### Dia N".
export function hasRequiredItinerarySections(content: string): boolean {
  const sections = splitSections(content);
  const has = (keywords: string[]) =>
    Object.keys(sections).some((k) => keywords.some((word) => k.includes(word)));
  const keyFor = (keywords: string[]): string | null =>
    Object.keys(sections).find((k) => keywords.some((word) => k.includes(word))) ?? null;
  if (!has(["documentacao", "requisitos"])) return false;
  if (!has(["links"])) return false;
  if (!hasOnlyAllowedLinkDomains(content)) return false;
  const diasBody = pick(sections, ["roteiro dia", "dia a dia"]);
  if (!diasBody) return false;
  if (parseDays(diasBody).length < 1) return false;
  // "Essencial", "Recomendações" e "Dicas Finais" precisam ser TRÊS seções
  // de verdade, cada uma com seu próprio título — a IA às vezes junta as
  // três num título só (ex.: "## Essencial, Recomendações e Dicas Finais"),
  // e nesse caso as três buscas por palavra-chave acabam apontando pra essa
  // MESMA seção fundida, fazendo o app mostrar o mesmo texto nas três abas.
  // Exigir que as três chaves existam E sejam diferentes entre si pega esse
  // caso e aciona o safety-net de reformatação automaticamente.
  const essencialKey = keyFor(["essencial"]);
  const recomendaKey = keyFor(["recomenda"]);
  const dicasKey = keyFor(["dicas"]);
  if (!essencialKey || !recomendaKey || !dicasKey) return false;
  if (new Set([essencialKey, recomendaKey, dicasKey]).size < 3) return false;
  return true;
}

// --- Serialização de volta pra Markdown (edição direta do roteiro) ---
//
// A edição direta (remover/reordenar atividades sem passar pela IA) só
// mexe na seção "Roteiro Dia a Dia" — todas as outras seções (documentação,
// hospedagem, links etc.) ficam exatamente como a Luna escreveu, sem
// nenhuma tentativa de reconstruir texto que já está certo. Isso evita o
// risco de uma reconstrução genérica "perder" nuances de outras seções que
// o parser não guarda 1:1 (ex.: os links de Voos/Ônibus/Carro são fundidos
// num único campo pro app exibir agrupado — reconstruir a partir DAÍ
// mudaria a subdivisão original). Editar só o pedaço editado é mais seguro.

const ACTIVITY_KIND_LABEL: Record<Exclude<ItineraryActivity["kind"], "outro">, string> = {
  voo: "voo",
  refeicao: "refeição",
  passeio: "passeio",
  transporte: "transporte",
  hospedagem: "hospedagem",
};

function serializeActivityLine(activity: ItineraryActivity): string {
  const tag = activity.kind === "outro" ? "" : `[${ACTIVITY_KIND_LABEL[activity.kind]}] `;
  const place = activity.places[0];
  const local = place ? ` {{LOCAL: ${place}}}` : "";
  return `- ${tag}${activity.text}${local}`;
}

export function serializeDays(dias: ItineraryDay[]): string {
  return dias
    .map((day) => {
      const lines = day.activities.map(serializeActivityLine).join("\n");
      return `### ${day.title}\n${lines}`;
    })
    .join("\n\n");
}

// Substitui SÓ o corpo da seção "Roteiro Dia a Dia" dentro do texto bruto
// original, preservando literalmente todo o resto do roteiro (cabeçalho,
// outras seções, formatação). Localiza a seção pelo mesmo critério de
// palavra-chave usado no resto deste arquivo (splitSections/pick), então
// continua funcionando mesmo que a Luna varie levemente o emoji do título.
export function updateDaysInRawContent(raw: string, dias: ItineraryDay[]): string {
  const headingRegex = /^##\s+.*$/gm;
  const matches = Array.from(raw.matchAll(headingRegex));
  const targetIndex = matches.findIndex((m) => {
    const title = normalize(m[0].replace(/^##\s+/, ""));
    return title.includes("roteiro dia") || title.includes("dia a dia");
  });
  if (targetIndex === -1) return raw;

  const target = matches[targetIndex]!;
  const bodyStart = target.index! + target[0].length;
  const bodyEnd = targetIndex + 1 < matches.length ? matches[targetIndex + 1]!.index! : raw.length;

  const before = raw.slice(0, bodyStart);
  const after = raw.slice(bodyEnd);
  const newBody = `
${serializeDays(dias)}

`;
  return `${before}${newBody}${after}`;
}

export function findLatestItinerary(
  messages: Array<{ role: string; content: string }>,
): Itinerary | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]!;
    if (message.role === "assistant" && isItineraryMessage(message.content)) {
      return parseItinerary(message.content);
    }
  }
  return null;
}

export function extractLinks(body: string): Array<{ label: string; url: string }> {
  const links: Array<{ label: string; url: string }> = [];
  const regex = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let match = regex.exec(body);
  while (match) {
    links.push({ label: match[1]!, url: decorateAffiliateUrl(match[2]!) });
    match = regex.exec(body);
  }
  return links;
}

const BROAD_REGION_DESTINATION =
  /\b(europa|nordeste|sul\s+do\s+brasil|sudeste|centro-oeste|norte\s+do\s+brasil|am[eé]rica|caribe|[aá]sia|[aá]frica|oceania|oriente\s+m[eé]dio|brasil|mundo|internacional)\b/i;

export function isMacroRegionDestination(destination?: string): boolean {
  if (!destination) return false;
  return BROAD_REGION_DESTINATION.test(destination.trim());
}

function stripParentheticalDateNotes(raw: string): string {
  return raw
    .replace(
      /\s*\((?:[^)]*\d{1,2}\/\d{1,2}[^)]*|[^)]*\b(?:noites?|dias?|di[aá]rias?|check-?in|check-?out)\b[^)]*)\)\s*/gi,
      " ",
    )
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Extrai nomes de lugares de uma seção (tanto de imagens ![Nome](url) quanto
// de itens de lista - **Nome do Hotel/Restaurante** quando não há foto),
// ignorando cabeçalhos ### **Cidade (datas)** para nunca poluir as rotas.
export function extractSectionPlaceNames(body: string, destinationFallback?: string): string[] {
  const names: string[] = [];
  const shouldQualify =
    Boolean(destinationFallback) && !isMacroRegionDestination(destinationFallback);

  const pushUnique = (raw: string) => {
    const clean = stripParentheticalDateNotes(raw)
      .replace(/[:.,;!?]+$/, "")
      .trim();
    if (!clean || GENERIC_BOLD_LABEL.test(clean)) return;
    if (/^(cidade|trecho|localiza[cç][aã]o|bairro|di[aá]ria|faixa|estilo|per[ií]odo)/i.test(clean))
      return;
    const qualified =
      shouldQualify && destinationFallback && !clean.includes(",")
        ? `${clean}, ${destinationFallback}`
        : clean;
    if (!names.includes(qualified)) names.push(qualified);
  };

  for (const imgName of extractImageNames(body)) {
    pushUnique(imgName);
  }
  // Prioriza itens em lista (- **Hotel X** / * **Restaurante Y**), pulando ### **Cidade (10/12 a 13/12)**
  for (const m of body.matchAll(/(?:^|\n)\s*[-*]\s+\*\*([^*]{3,70})\*\*/g)) {
    if (m[1]) pushUnique(m[1]);
  }
  if (names.length === 0) {
    for (const m of body.matchAll(/(?:^|\n)(?!\s*#)\s*\*\*([^*]{3,70})\*\*/g)) {
      if (m[1]) pushUnique(m[1]);
    }
  }
  return names;
}

// Extrai os nomes (texto alt) de cada imagem markdown ![nome](url) de um
// trecho — usado pra saber quais lugares (hotéis/restaurantes) têm foto
// resolvida, e assim buscar as coordenadas deles pra desenhar o mapa.
export function extractImageNames(body: string): string[] {
  const names: string[] = [];
  const regex = /!\[([^\]]+)\]\([^)]+\)/g;
  let match = regex.exec(body);
  while (match) {
    names.push(match[1]!);
    match = regex.exec(body);
  }
  return names;
}
