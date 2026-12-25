// Destinos amplos (país, região ou continente): só para eles faz sentido
// perguntar "quais cidades?". Quem já disse uma cidade, ou várias, não precisa
// responder de novo.
const BROAD = new Set(
  `europa|leste europeu|europa oriental|escandinavia|balcas|asia|sudeste asiatico|africa|oceania|
america do sul|america do norte|america central|america latina|caribe|oriente medio|mediterraneo|
mundo|internacional|exterior|qualquer lugar|surpresa|me surpreenda|destino a definir|
brasil|nordeste|nordeste brasileiro|nordeste do brasil|norte|norte do brasil|sul|sul do brasil|
sudeste|centro-oeste|amazonia|pantanal|patagonia|andes|toscana|provenca|algarve|andaluzia|
california|florida|costa leste|costa oeste|
bahia|ceara|pernambuco|alagoas|sergipe|paraiba|rio grande do norte|maranhao|piaui|para|amazonas|
minas gerais|espirito santo|parana|santa catarina|rio grande do sul|goias|mato grosso|
mato grosso do sul|tocantins|serra gaucha|
estados unidos|eua|usa|canada|mexico|cuba|costa rica|panama|guatemala|republica dominicana|jamaica|
argentina|chile|uruguai|paraguai|bolivia|peru|equador|colombia|venezuela|
portugal|espanha|franca|italia|alemanha|austria|suica|belgica|holanda|paises baixos|luxemburgo|
inglaterra|reino unido|escocia|irlanda|pais de gales|dinamarca|suecia|noruega|finlandia|islandia|
polonia|republica tcheca|tchequia|eslovaquia|hungria|romenia|bulgaria|grecia|ilhas gregas|croacia|
eslovenia|servia|montenegro|albania|malta|chipre|turquia|russia|georgia|armenia|
marrocos|egito|tunisia|africa do sul|namibia|botsuana|quenia|tanzania|madagascar|
israel|jordania|emirados arabes|emirados arabes unidos|arabia saudita|catar|oma|
japao|china|coreia do sul|coreia|tailandia|vietna|camboja|laos|indonesia|malasia|filipinas|india|
nepal|sri lanka|maldivas|taiwan|australia|nova zelandia`
    .replace(/\n/g, "")
    .split("|"),
);

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.!?]+$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(o|a|os|as|pro|pra|para o|para a) (?=\S)/, "");
}

export function isBroadDestination(value: unknown): boolean {
  if (typeof value !== "string") return true;
  const clean = normalize(value);
  return !clean || BROAD.has(clean);
}

/** Cidades citadas no destino ("Roma, Florença e Veneza de trem, Itália"), sem os países. */
export function citiesFromDestination(value: unknown): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(/\s*(?:\+|,|;|\be\b|\/)\s*/i)
    .map((part) => part.replace(/\s+de (trem|carro|[oô]nibus|barco)\s*$/i, "").trim())
    .filter((part) => part.length > 1 && !isBroadDestination(part))
    .slice(0, 4);
}
