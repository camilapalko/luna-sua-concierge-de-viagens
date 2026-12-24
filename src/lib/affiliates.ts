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

/**
 * Envelopa uma URL final via Travelpayouts (`https://tp.media/r`).
 * Exige o formato `"campaign_id:promo_id"` (ex.: `"541:8310"`), garantindo
 * redirecionamento HTTP 302 válido tanto na web quanto dentro do PDF.
 */
function wrapTravelpayouts(programSpec: string, targetUrl: string): string | null {
  const marker = env("VITE_TRAVELPAYOUTS_MARKER");
  const trs = env("VITE_TRAVELPAYOUTS_TRS");
  if (!marker || !programSpec || !programSpec.includes(":")) return null;
  const [campaignId, promoId] = programSpec.split(":").map((s) => s.trim());
  if (!campaignId || !promoId) return null;
  const tp = new URL("https://tp.media/r");
  tp.searchParams.set("campaign_id", campaignId);
  tp.searchParams.set("marker", marker);
  tp.searchParams.set("p", promoId);
  if (trs) tp.searchParams.set("trs", trs);
  tp.searchParams.set("u", targetUrl);
  tp.searchParams.set("sub_id", "luna");
  return tp.toString();
}

/** Envelopa um link específico em qualquer endpoint da Stay22 Allez (`booking`, `vrbo`, `getyourguide`, `viator`, `kayak`, `roam`). */
function wrapStay22Link(
  targetUrl: string,
  aid: string,
  provider: "booking" | "vrbo" | "getyourguide" | "viator" | "kayak" | "roam",
  extraParams?: Record<string, string>,
): string {
  const allez = new URL(`https://www.stay22.com/allez/${provider}`);
  allez.searchParams.set("aid", aid);
  allez.searchParams.set("campaign", "luna");
  if (extraParams) {
    for (const [k, v] of Object.entries(extraParams)) {
      if (v) allez.searchParams.set(k, v);
    }
  }
  allez.searchParams.set("link", targetUrl);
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

  // 1a. Hospedagem: Booking.com -> Stay22 (Allez/Roam) ou AID direto do Booking
  if (matchesDomain(host, "booking.com")) {
    if (!parsed.searchParams.has("selected_currency")) {
      parsed.searchParams.set("selected_currency", "BRL");
    }
    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) {
      const provider = env("VITE_AFFILIATE_STAY22_PROVIDER") === "roam" ? "roam" : "booking";
      const checkin = parsed.searchParams.get("checkin") ?? "";
      const checkout = parsed.searchParams.get("checkout") ?? "";
      const ss = parsed.searchParams.get("ss") ?? "";
      return wrapStay22Link(parsed.toString(), stay22Aid, provider, {
        ...(provider === "roam" && ss ? { address: ss } : {}),
        ...(checkin ? { checkin } : {}),
        ...(checkout ? { checkout } : {}),
      });
    }

    const bookingAid = env("VITE_AFFILIATE_BOOKING_AID");
    if (bookingAid) parsed.searchParams.set("aid", bookingAid);
    return parsed.toString();
  }

  // 1b. Casas e Apartamentos de Temporada (estilo Airbnb): Vrbo -> Stay22 Allez
  if (matchesDomain(host, "vrbo.com")) {
    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) {
      const dest = parsed.searchParams.get("destination") ?? "";
      const checkin = parsed.searchParams.get("d1") ?? "";
      const checkout = parsed.searchParams.get("d2") ?? "";
      return wrapStay22Link(parsed.toString(), stay22Aid, "vrbo", {
        ...(dest ? { address: dest } : {}),
        ...(checkin ? { checkin } : {}),
        ...(checkout ? { checkout } : {}),
      });
    }
    return parsed.toString();
  }

  // 1c. Kayak (Voos e Carros Alugados monetizados na hora via Stay22 Allez)
  if (matchesDomain(host, "kayak.com.br") || matchesDomain(host, "kayak.com")) {
    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) return wrapStay22Link(parsed.toString(), stay22Aid, "kayak");
    return parsed.toString();
  }

  // 2a. GetYourGuide -> Travelpayouts, Partner ID direto, ou Stay22 Allez (ativo sem mínimo de tráfego)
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
      return parsed.toString();
    }

    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) return wrapStay22Link(parsed.toString(), stay22Aid, "getyourguide");
    return parsed.toString();
  }

  // 2b. Viator -> Travelpayouts, PID direto, ou Stay22 Allez (ativo sem mínimo de tráfego)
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
      return parsed.toString();
    }

    const stay22Aid = env("VITE_AFFILIATE_STAY22_AID");
    if (stay22Aid) return wrapStay22Link(parsed.toString(), stay22Aid, "viator");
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

  // 13. Passagens Promo / Vai de Promo (mesma rede Parceiros Promo da Seguros Promo)
  if (matchesDomain(host, "passagenspromo.com.br") || matchesDomain(host, "vaidepromo.com.br")) {
    const ppCode =
      env("VITE_AFFILIATE_PASSAGENSPROMO_CODE") || env("VITE_AFFILIATE_SEGUROSPROMO_CODE");
    if (ppCode) {
      parsed.searchParams.set("p", ppCode);
      parsed.searchParams.set("utm_medium", "afiliado");
      parsed.searchParams.set("utm_source", "luna");
    }
    return parsed.toString();
  }

  // 14. Omio (Trens e Ônibus na Europa / América do Norte — via Travelpayouts)
  if (matchesDomain(host, "omio.com.br") || matchesDomain(host, "omio.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_OMIO"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 15. Tiqets (Ingressos de museus e atrações — via Travelpayouts)
  if (matchesDomain(host, "tiqets.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_TIQETS"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 16. Câmbio e Conta Global: Wise e Nomad
  if (matchesDomain(host, "wise.com")) {
    const wiseUrl = env("VITE_AFFILIATE_WISE_URL");
    if (wiseUrl && /^https:\/\//i.test(wiseUrl)) return wiseUrl;
    return parsed.toString();
  }
  if (matchesDomain(host, "nomadglobal.com")) {
    const nomadUrl = env("VITE_AFFILIATE_NOMAD_URL");
    if (nomadUrl && /^https:\/\//i.test(nomadUrl)) return nomadUrl;
    return parsed.toString();
  }

  // 17. AirHelp (Indenização por voo atrasado/cancelado — link pronto Travelpayouts)
  if (matchesDomain(host, "airhelp.com")) {
    const airhelpUrl = env("VITE_AFFILIATE_AIRHELP_URL");
    if (airhelpUrl && /^https:\/\//i.test(airhelpUrl)) return airhelpUrl;
    return parsed.toString();
  }

  // 18. Holafly (eSIM com dados ilimitados — via Impact ou URL direta)
  if (matchesDomain(host, "holafly.com")) {
    const holaflyImpact = env("VITE_AFFILIATE_HOLAFLY_IMPACT_BASE");
    if (holaflyImpact) return wrapImpact(holaflyImpact, parsed.toString());
    const holaflyUrl = env("VITE_AFFILIATE_HOLAFLY_URL");
    if (holaflyUrl && /^https:\/\//i.test(holaflyUrl)) return holaflyUrl;
    return parsed.toString();
  }

  // 19. Klook (Parques Disney/Universal, JR Pass e Ásia — via Travelpayouts)
  if (matchesDomain(host, "klook.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_KLOOK"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 20. Welcome Pickups (Transfer receptivo boutique — via Travelpayouts)
  if (matchesDomain(host, "welcomepickups.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_WELCOMEPICKUPS"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 21. Radical Storage (Guarda-volumes internacional — via Travelpayouts)
  if (matchesDomain(host, "radicalstorage.com")) {
    const tpWrapped = wrapTravelpayouts(env("VITE_TP_PROGRAM_RADICALSTORAGE"), parsed.toString());
    if (tpWrapped) return tpWrapped;
    return parsed.toString();
  }

  // 22. Bounce / Nannybag (Guarda-volumes de malas)
  if (
    matchesDomain(host, "bounce.com") ||
    matchesDomain(host, "usebounce.com") ||
    matchesDomain(host, "nannybag.com")
  ) {
    const bounceUrl = env("VITE_AFFILIATE_BOUNCE_URL");
    if (bounceUrl && /^https:\/\//i.test(bounceUrl)) return bounceUrl;
    return parsed.toString();
  }

  // 23. Ferryhopper (Ferries na Itália, Ilhas Gregas e Mediterrâneo)
  if (matchesDomain(host, "ferryhopper.com")) {
    const fhUrl = env("VITE_AFFILIATE_FERRYHOPPER_URL");
    if (fhUrl && /^https:\/\//i.test(fhUrl)) return fhUrl;
    const fhCode = env("VITE_AFFILIATE_FERRYHOPPER_CODE");
    if (fhCode) parsed.searchParams.set("aff_uid", fhCode);
    return parsed.toString();
  }

  // 24. Amazon Associados Brasil (Itens essenciais de mala e viagem)
  if (matchesDomain(host, "amazon.com.br")) {
    const amazonTag = env("VITE_AFFILIATE_AMAZON_TAG");
    if (amazonTag) {
      parsed.searchParams.set("tag", amazonTag);
      if (!parsed.searchParams.has("linkCode")) parsed.searchParams.set("linkCode", "ll2");
    }
    return parsed.toString();
  }

  return parsed.toString();
}

/** Link para itens essenciais de mala na Amazon Brasil (monetizado com tag de associada). */
export function packingEssentialsAmazonUrl(): string {
  return decorateAffiliateUrl(
    "https://www.amazon.com.br/s?k=acessorios+organizador+mala+viagem+adaptador",
  );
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

  // 2) Fallback: itens em lista (- **Nome do Hotel**) caso o roteiro não tenha foto,
  // ignorando subtítulos ### **Cidade (datas)**
  if (queries.length === 0) {
    for (const m of hospedagemMarkdown.matchAll(/(?:^|\n)\s*[-*]\s+\*\*([^*]{3,70})\*\*/g)) {
      const raw = (m[1] ?? "").replace(/:$/, "").trim();
      if (!raw || /^(op[cç][aã]o|cidade|trecho|pre[cç]o|di[aá]ria|localiza)/i.test(raw)) continue;
      if (/\d{1,2}\/\d{1,2}/.test(raw)) continue;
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

/** Metadados do parceiro afiliado (nome normalizado para métricas + cupom ativo quando existir). */
export type AffiliatePartnerMeta = {
  partner: string;
  coupon?: string;
  discountLabel?: string;
};

export function getAffiliatePartnerMeta(rawOrDecoratedUrl: string): AffiliatePartnerMeta {
  const lower = rawOrDecoratedUrl.toLowerCase();
  let unwrapped = lower;
  try {
    const parsed = new URL(rawOrDecoratedUrl);
    const inner =
      parsed.searchParams.get("u") ??
      parsed.searchParams.get("link") ??
      parsed.searchParams.get("ulp");
    if (inner) unwrapped = `${lower} ${decodeURIComponent(inner).toLowerCase()}`;
  } catch {
    // mantém string bruta
  }

  if (unwrapped.includes("holafly")) {
    const coupon = env("VITE_AFFILIATE_HOLAFLY_COUPON") || "LUNACONCIERGE";
    return {
      partner: "holafly",
      coupon,
      discountLabel: "5% OFF",
    };
  }
  if (unwrapped.includes("booking.com") || unwrapped.includes("allez/booking")) {
    return { partner: "booking" };
  }
  if (unwrapped.includes("vrbo.com") || unwrapped.includes("allez/vrbo")) {
    return { partner: "vrbo" };
  }
  if (unwrapped.includes("getyourguide") || unwrapped.includes("allez/getyourguide")) {
    return { partner: "getyourguide" };
  }
  if (unwrapped.includes("viator") || unwrapped.includes("allez/viator")) {
    return { partner: "viator" };
  }
  if (unwrapped.includes("kayak")) return { partner: "kayak" };
  if (unwrapped.includes("airalo")) return { partner: "airalo" };
  if (unwrapped.includes("seguroviagem.srv.br")) return { partner: "real_seguro" };
  if (unwrapped.includes("segurospromo")) return { partner: "seguros_promo" };
  if (unwrapped.includes("passagenspromo") || unwrapped.includes("vaidepromo")) {
    return { partner: "passagens_promo" };
  }
  if (unwrapped.includes("klook")) return { partner: "klook" };
  if (unwrapped.includes("tiqets")) return { partner: "tiqets" };
  if (unwrapped.includes("civitatis")) return { partner: "civitatis" };
  if (unwrapped.includes("kiwitaxi")) return { partner: "kiwitaxi" };
  if (unwrapped.includes("welcomepickups")) return { partner: "welcome_pickups" };
  if (unwrapped.includes("radicalstorage")) return { partner: "radical_storage" };
  if (unwrapped.includes("bounce.com") || unwrapped.includes("nannybag")) {
    return { partner: "bounce" };
  }
  if (unwrapped.includes("airhelp")) return { partner: "airhelp" };
  if (unwrapped.includes("amazon.com.br") || unwrapped.includes("amzn.to")) {
    return { partner: "amazon" };
  }
  if (unwrapped.includes("ferryhopper")) return { partner: "ferryhopper" };
  if (unwrapped.includes("omio")) return { partner: "omio" };
  if (unwrapped.includes("wise.com")) return { partner: "wise" };
  if (unwrapped.includes("nomadglobal")) return { partner: "nomad" };
  if (unwrapped.includes("rentcars")) return { partner: "rentcars" };
  if (unwrapped.includes("discovercars")) return { partner: "discover_cars" };
  if (unwrapped.includes("clickbus")) return { partner: "clickbus" };
  if (unwrapped.includes("buser")) return { partner: "buser" };
  if (unwrapped.includes("skyscanner")) return { partner: "skyscanner" };
  if (unwrapped.includes("google.com/travel/flights")) return { partner: "google_flights" };

  return { partner: "outro" };
}

/** URL opcional do script automático da Travelpayouts (LinkSwitcher / Drive emrld.cc). */
export const TRAVELPAYOUTS_SCRIPT_SRC = env("VITE_TRAVELPAYOUTS_SCRIPT_SRC");
