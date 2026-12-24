import { trackFunnelEvent, type FunnelStep } from "@/lib/funnel.functions";
import { getAffiliatePartnerMeta } from "@/lib/affiliates";

const SESSION_KEY = "luna:sid";

// Id anonimo do navegador, guardado no localStorage, para ligar as etapas de
// antes e depois do login sem depender de cookie nem de dado pessoal.
function sessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let sid = window.localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      window.localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

// Registra uma etapa do funil. Nunca trava nem quebra a tela: qualquer falha
// e ignorada em silencio.
export function trackStep(
  step: FunnelStep,
  options?: { tripId?: string | null; meta?: Record<string, string | number | boolean> },
): void {
  const sid = sessionId();
  if (!sid) return;
  trackFunnelEvent({
    data: { sessionId: sid, step, tripId: options?.tripId ?? null, meta: options?.meta },
  }).catch(() => {});
}

export function trackAffiliateClick(params: {
  url: string;
  placement: string;
  destination?: string | undefined;
  tripId?: string | null | undefined;
}): void {
  const { partner } = getAffiliatePartnerMeta(params.url);
  const meta: Record<string, string | number | boolean> = {
    partner,
    placement: params.placement.slice(0, 80),
  };
  if (params.destination) {
    meta["destination"] = params.destination.slice(0, 120);
  }
  const cleanTripId =
    params.tripId &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.tripId)
      ? params.tripId
      : null;
  trackStep("clique_afiliado", { tripId: cleanTripId, meta });
}
