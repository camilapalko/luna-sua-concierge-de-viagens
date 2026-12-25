import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Etapas do funil que o app registra. Mantenha em sincronia com o README.
export const FUNNEL_STEPS = [
  "landing_cta", // clicou em "Comecar meu planejamento" na pagina inicial
  "intake_iniciado", // respondeu a primeira pergunta (ou usou um atalho)
  "intake_concluido", // respondeu a ultima pergunta
  "login_pedido", // terminou o intake sem estar logado e foi mandado pro login
  "viagem_criada", // a viagem foi criada no banco
  "roteiro_gerado", // a Luna entregou o roteiro completo
  "clique_afiliado", // clicou em um link de parceiro afiliado para reservar
  "erro_resposta", // a Luna nao conseguiu responder uma mensagem
  "swipe_concluido", // terminou de deslizar as atrações
  "upsell_escolha", // escolheu uma opção no convite para completar a viagem
] as const;

export type FunnelStep = (typeof FUNNEL_STEPS)[number];

const metaSchema = z
  .record(z.string().max(40), z.union([z.string().max(300), z.number(), z.boolean()]))
  .refine((m) => Object.keys(m).length <= 10, "meta grande demais");

// Funcao publica (o intake roda sem login) que grava com a service role.
// Por isso valida tudo e limita disparos por IP.
export const trackFunnelEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z.string().min(8).max(64),
        step: z.enum(FUNNEL_STEPS),
        tripId: z.string().uuid().nullish(),
        meta: metaSchema.optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const [{ getRequest }, { checkRateLimit, clientKeyFromRequest }, { supabaseAdmin }] =
      await Promise.all([
        import("@tanstack/react-start/server"),
        import("@/lib/rate-limit.server"),
        import("@/integrations/supabase/client.server"),
      ]);
    if (!checkRateLimit(`funnel:${clientKeyFromRequest(getRequest())}`, 60, 60_000)) {
      return { ok: false };
    }
    const { error } = await supabaseAdmin.from("funnel_events").insert({
      session_id: data.sessionId,
      step: data.step,
      trip_id: data.tripId ?? null,
      meta: data.meta ?? {},
    });
    return { ok: !error };
  });
