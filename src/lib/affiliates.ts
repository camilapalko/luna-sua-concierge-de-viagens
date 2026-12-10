// Motor central de links de afiliados e deep links de busca da Luna.
//
// Cobre os 12 programas do checklist da Luna:
//  1. Stay22 (Allez/Roam) -> Booking.com, Expedia, Hotels.com, Vrbo, Agoda
//  2. Travelpayouts -> GetYourGuide, Viator (e opcionalmente Discover Cars, Kiwitaxi, Airalo)
//  3. Skyscanner (via Impact)
//  4. ClickBus
//  5. Buser (via Admitad)
//  6. Rentcars
//  7. Discover Cars (direto ou via Travelpayouts)
//  8. Real Seguro Viagem
//  9. Seguros Promo
// 10. Airalo (via Impact ou Travelpayouts)
// 11. Kiwitaxi (direto ou via Travelpayouts)
// 12. Civitatis
//
// Todos os IDs vêm de variáveis `VITE_AFFILIATE_*` / `VITE_TRAVELPAYOUTS_*`.
// Enquanto um ID ainda não estiver preenchido, o link continua funcionando
// normalmente como deep link limpo (em pt-BR e BRL quando suportado) — e,
// assim que o ID for configurado, 100% dos roteiros (novos, antigos, links
// compartilhados e PDFs baixados) passam a sair monetizados automaticamente.

function env(key: string): string {
  const raw = (import.meta.env as Record<string, unknown>)[key];
  return typeof raw === "string" ? raw.trim() : "";
}

/** Envelopa uma URL final em um link base da Impact (`https://parceiro.pxf.io/c/...`). */
function wrapImpact(baseUrl: string, targetUrl: string): string {
  try {
    const wrapper = new URL(baseUrl);
    wrapper.searchParams.set("u", targetUrl);
    if (!wrapper.searchParams.has("subId1")) {
      wrapper.searchParams.set("subId1", "luna");
    }
    return wrapper.toString();
  } catch {
    return targetUrl;
  }
}

/** Envelopa uma URL final em um link base da Admitad (`https://ad.admitad.com/g/<codigo>/`). */
function wrapAdmitad(baseUrl: string, targetUrl: string): string {
  try {
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    const wrapper = new URL(normalizedBase);
    wrapper.searchParams.set("ulp", targetUrl);
    if (!wrapper.searchParams.has("subid")) {
      wrapper.searchParams.set("subid", "luna");
    }
    return wrapper.toString();
  } catch {
    return targetUrl;
  }
}

/** Envelopa uma URL final via Travelpayouts (`https://tp.media/r`). */
function wrapTravelpayouts(programId: string, targetUrl: string): string | null {
  const marker = env("VITE_TRAVELPAYOUTS_MARKER");
  const trs = env("VITE_TRAVELPAYOUTS_TRS");
  if (!marker || !programId) return null;
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("marker", marker);
  if (trs) tp.searchParams.set("trs", trs);
  tp.searchParams.set("p", programId);
  tp.searchParams.set("u", targetUrl);
  tp.searchParams.set("sub_id", "luna");
  return tp.toString();
}

/** Envelopa uma busca de hospedagem via Stay22 Allez (`booking` ou `roam`). */
function wrapStay22(bookingUrl: URL, aid: string): string {
  const provider = env("VITE_AFFILIATE_STAY22_PROVIDER") === "roam" ? "roam" : "booking";
  const allez = new URL(`https://www.stay22.com/allez/${provider}`);
  allez.searchParams.set("aid", aid);
  allez.searchParams.set("campaign", "luna");

  const ss = bookingUrl.searchParams.get("ss");
  const checkin = bookingUrl.searchParams.get("checkin");
  const checkout = bookingUrl.searchParams.get("checkout");

  if (provider === "roam" && ss) {
    allez.searchParams.set("address", ss);
    if (checkin) allez.searchParams.set("checkin", checkin);
    if (checkout) allez.searchParams.set("checkout", checkout);
  } else {
    if (checkin) allez.searchParams.set("checkin", checkin);
    if (checkout) allez.searchParams.set("checkout", checkout);
    allez.searchParams.set("link", bookingUrl.toString());
  }
  return allez.toString();
}

function matchesDomain(hostname: string, domain: string): boolean {
  return hostname === domain || hostname.endsWith(`.${domain}`);
}

/**
 * Normaliza o idioma/moeda do link de parceiro e aplica automaticamente as
 * credenciais de afiliada configuradas no ambiente.
 */
export function decorateAffiliateUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return rawUrl;
  }

  const host = parsed.hostname.toLowerCase();

  // 0. Google Flights (sem afiliado, mas força português e preços em R$)
  if (matchesDomain(host, "google.com") && parsed.pathname.startsWith("/travel/flights")) {
    if (!parsed.searchParams.has("hl")) parsed.searchParams.set("hl", "pt-BR");
    if (!parsed.searchParams.has("curr")) parsed.searchParams.set("curr", "BRL");
    return parsed.toString();
  }

  // 1. Hospedagem: Booking.com -> Stay22 (Allez/Roam) ou AID direto do Booking
  if (matchesDomain(host, "booking.com")) {
    if (!parsed.searchParams.has("selected_currency")) {
      parsed.searchParams.set("selected_currency", "BRL");
    }
    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) return wrapStay22(parsed, stay22Aid);

    const bookingAid = env("VITE_AFFILIATE_BOOKING_AID");
    if (bookingAid) parsed.searchParams.set("aid", bookingAid);
    return parsed.toString();
  }

  // 2a. GetYourGuide -> Travelpayouts ou Partner ID direto
  if (matchesDomain(host, "getyourguide.com")) {
    if (parsed.pathname === "/s/" || parsed.pathname === "/s") {
      parsed.pathname = "/pt-br/s/";
    }
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_GYG"), parsed.toString());
    if (tpWrapped) return tpWrapped;

    const gygBase = env("VITE_AFFILIATE_GYG_BASE");
    if (gygBase) return wrapImpact(gygBase, parsed.toString());

    const partnerId = env("VITE_AFFILIATE_GYG_PARTNER_ID");
    if (partnerId) {
      parsed.searchParams.set("partner_id", partnerId);
      parsed.searchParams.set("utm_medium", "online_publisher");
      parsed.searchParams.set("cmp", "luna");
    }
    return parsed.toString();
  }

  // 2b. Viator -> Travelpayouts ou PID direto
  if (matchesDomain(host, "viator.com")) {
    if (parsed.hostname === "www.viator.com" && !parsed.pathname.startsWith("/pt-BR")) {
      parsed.pathname = `/pt-BR${parsed.pathname.startsWith("/") ? "" : "/"}${parsed.pathname}`;
    }
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_VIATOR"), parsed.toString());
    if (tpWrapped) return tpWrapped;

    const pid = env("VITE_AFFILIATE_VIATOR_PID");
    if (pid) {
      parsed.searchParams.set("pid", pid);
      if (!parsed.searchParams.has("mcid")) parsed.searchParams.set("mcid", "42383");
      parsed.searchParams.set("medium", "link");
    }
    return parsed.toString();
  }

  // 3. Skyscanner (via Impact)
  if (matchesDomain(host, "skyscanner.com.br") || matchesDomain(host, "skyscanner.com")) {
    const impactBase = env("VITE_AFFILIATE_SKYSCANNER_IMPACT_BASE");
    if (impactBase) return wrapImpact(impactBase, parsed.toString());
    return parsed.toString();
  }

  // 4. ClickBus
  if (matchesDomain(host, "clickbus.com.br")) {
    const clickbusBase = env("VITE_AFFILIATE_CLICKBUS_BASE");
    if (clickbusBase) {
      return clickbusBase.includes("admitad.com")
        ? wrapAdmitad(clickbusBase, parsed.toString())
        : wrapImpact(clickbusBase, parsed.toString());
    }
    const clickbusRef = env("VITE_AFFILIATE_CLICKBUS_REF");
    if (clickbusRef) {
      parsed.searchParams.set("utm_source", clickbusRef);
      parsed.searchParams.set("utm_medium", "afiliado");
    }
    return parsed.toString();
  }

  // 5. Buser (via Admitad)
  if (matchesDomain(host, "buser.com.br")) {
    const admitadBase = env("VITE_AFFILIATE_BUSER_ADMITAD_BASE");
    if (admitadBase) return wrapAdmitad(admitadBase, parsed.toString());
    return parsed.toString();
  }

  // 6. Rentcars
  if (matchesDomain(host, "rentcars.com") || matchesDomain(host, "rentcars.com.br")) {
    if (parsed.pathname === "/" || parsed.pathname === "") {
      parsed.pathname = "/pt-br/";
    }
    const rentcarsBase = env("VITE_AFFILIATE_RENTCARS_BASE");
    if (rentcarsBase) return wrapImpact(rentcarsBase, parsed.toString());

    const rentcarsCode = env("VITE_AFFILIATE_RENTCARS_CODE");
    if (rentcarsCode) parsed.searchParams.set("c", rentcarsCode);
    return parsed.toString();
  }

  // 7. Discover Cars (via Travelpayouts ou a_aid direto)
  if (matchesDomain(host, "discovercars.com")) {
    if (parsed.pathname === "/" || parsed.pathname === "") {
      parsed.pathname = "/pt";
    }
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_DISCOVERCARS"), parsed.toString());
    if (tpWrapped) return tpWrapped;

    const dcAid = env("VITE_AFFILIATE_DISCOVERCARS_AID");
    if (dcAid) parsed.searchParams.set("a_aid", dcAid);
    return parsed.toString();
  }

  // 8. Real Seguro Viagem (app.seguroviagem.srv.br/indica -> ?ag=)
  if (matchesDomain(host, "seguroviagem.srv.br")) {
    const realCode = env("VITE_AFFILIATE_REALSEGURO_CODE");
    if (realCode) parsed.searchParams.set("ag", realCode);
    return parsed.toString();
  }

  // 9. Seguros Promo (?p=<codigo>&utm_medium=afiliado&utm_source=luna)
  if (matchesDomain(host, "segurospromo.com.br")) {
    const spCode = env("VITE_AFFILIATE_SEGUROSPROMO_CODE");
    if (spCode) {
      parsed.searchParams.set("p", spCode);
      parsed.searchParams.set("utm_medium", "afiliado");
      parsed.searchParams.set("utm_source", "luna");
    }
    return parsed.toString();
  }

  // 10. Airalo (via Impact ou Travelpayouts)
  if (matchesDomain(host, "airalo.com")) {
    if (!parsed.pathname.startsWith("/pt-br")) {
      parsed.pathname =
        parsed.pathname === "/"
          ? "/pt-br"
          : `/pt-br${parsed.pathname.startsWith("/") ? "" : "/"}${parsed.pathname}`;
    }
    const impactBase = env("VITE_AFFILIATE_AIRALO_IMPACT_BASE");
    if (impactBase) return wrapImpact(impactBase, parsed.toString());

    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_AIRALO"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 11. Kiwitaxi (via Travelpayouts ou ?pap= direto)
  if (matchesDomain(host, "kiwitaxi.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_KIWITAXI"), parsed.toString());
    if (tpWrapped) return tpWrapped;

    const pap = env("VITE_AFFILIATE_KIWITAXI_PAP");
    if (pap) parsed.searchParams.set("pap", pap);
    return parsed.toString();
  }

  // 12. Civitatis (?aid=)
  if (matchesDomain(host, "civitatis.com")) {
    const civAid = env("VITE_AFFILIATE_CIVITATIS_AID");
    if (civAid) parsed.searchParams.set("aid", civAid);
    return parsed.toString();
  }

  return parsed.toString();
}

/** Link de busca direta de um passeio específico no GetYourGuide (já monetizado). */
export function activityBookingUrl(place: string): string {
  const base = `https://www.getyourguide.com/pt-br/s/?q=${encodeURIComponent(place)}`;
  return decorateAffiliateUrl(base);
}

/** Link de busca direta de um hotel/pousada específico no Booking/Stay22 (já monetizado). */
export function hotelBookingUrl(
  hotelQuery: string,
  dates?: { checkin?: string; checkout?: string },
): string {
  const url = new URL("https://www.booking.com/searchresults.pt-br.html");
  url.searchParams.set("ss", hotelQuery);
  url.searchParams.set("selected_currency", "BRL");
  if (dates?.checkin) url.searchParams.set("checkin", dates.checkin);
  if (dates?.checkout) url.searchParams.set("checkout", dates.checkout);
  return decorateAffiliateUrl(url.toString());
}

/**
 * Extrai check-in/check-out dos links de hospedagem do roteiro (quando a IA já
 * preencheu AAAA-MM-DD) e monta botões diretos para cada hotel sugerido em
 * "Hospedagem Sugerida", deixando a pessoa a 1 clique de reservar.
 */
export function extractSuggestedHotelActions(
  hospedagemMarkdown: string,
  linksHospedagemMarkdown: string,
  destinationFallback?: string,
): Array<{ label: string; url: string }> {
  let checkin: string | undefined;
  let checkout: string | undefined;
  const bookingLinkMatch = /https?:\/\/[^\s)]*booking\.com[^\s)]*/i.exec(linksHospedagemMarkdown);
  if (bookingLinkMatch) {
    try {
      const u = new URL(bookingLinkMatch[0]);
      checkin = u.searchParams.get("checkin") ?? undefined;
      checkout = u.searchParams.get("checkout") ?? undefined;
    } catch {
      // sem datas no link: segue só com o nome do hotel
    }
  }

  const queries: string[] = [];
  // 1) Imagens resolvidas ![Nome do Hotel, Cidade](url) são a fonte mais limpa
  for (const m of hospedagemMarkdown.matchAll(/!\[([^\]]+)\]\([^)]+\)/g)) {
    const q = m[1]?.trim();
    if (q && !queries.includes(q)) queries.push(q);
  }

  // 2) Fallback: linhas com **Nome do Hotel** caso o roteiro não tenha foto
  if (queries.length === 0) {
    for (const m of hospedagemMarkdown.matchAll(
      /(?:^|\n)\s*(?:[-*]\s+|###\s+)?\*\*([^*]{3,70})\*\*/g,
    )) {
      const raw = (m[1] ?? "").replace(/:$/, "").trim();
      if (!raw || /^(op[cç][aã]o|cidade|trecho|pre[cç]o|di[aá]ria|localiza)/i.test(raw)) continue;
      const withCity =
        destinationFallback && !raw.includes(",") ? `${raw}, ${destinationFallback}` : raw;
      if (!queries.includes(withCity)) queries.push(withCity);
    }
  }

  return queries.slice(0, 4).map((query) => {
    const shortName = (query.split(",")[0] ?? query).trim();
    return {
      label: shortName,
      url: hotelBookingUrl(query, {
        ...(checkin ? { checkin } : {}),
        ...(checkout ? { checkout } : {}),
      }),
    };
  });
}

/** URL opcional do script automático da Travelpayouts (LinkSwitcher / Drive emrld.cc). */
export const TRAVELPAYOUTS_SCRIPT_SRC = env("VITE_TRAVELPAYOUTS_SCRIPT_SRC");
