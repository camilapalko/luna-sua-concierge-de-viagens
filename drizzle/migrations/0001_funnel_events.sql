-- Etapas do funil da Luna (visita -> intake -> login -> viagem -> roteiro).
-- Gravadas so pelo servidor (service role), por isso RLS ligado e sem policy:
-- ninguem le nem escreve direto do navegador.
CREATE TABLE IF NOT EXISTS public.funnel_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  session_id text NOT NULL,
  step text NOT NULL,
  trip_id uuid REFERENCES public.trips (id) ON DELETE SET NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS funnel_events_step_created_idx ON public.funnel_events (step, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS funnel_events_session_idx ON public.funnel_events (session_id);
--> statement-breakpoint
ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;
