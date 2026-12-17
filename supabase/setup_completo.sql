-- =============================================================================
-- Luna Concierge Digital de Viagens — Setup Completo do Banco (Supabase)
-- =============================================================================
-- Como usar:
-- 1. No novo projeto Supabase da Luna (região: South America / São Paulo),
--    abra "SQL Editor" -> "New query".
-- 2. Cole todo este arquivo e clique em "Run".
-- 3. Este script é 100% idempotente (seguro para rodar mais de uma vez).
-- =============================================================================

-- 1. Enum de status da viagem
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'trip_status') THEN
    CREATE TYPE public.trip_status AS ENUM ('planejando', 'finalizada');
  END IF;
END
$$;

-- 2. Função utilitária de updated_at
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- 3. Tabela principal de viagens (já incluindo compartilhamento e roteiro)
CREATE TABLE IF NOT EXISTS public.trips (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination TEXT NOT NULL DEFAULT '',
  origin TEXT,
  title TEXT,
  status public.trip_status NOT NULL DEFAULT 'planejando',
  profile JSONB NOT NULL DEFAULT '{}'::jsonb,
  share_token TEXT,
  share_enabled BOOLEAN NOT NULL DEFAULT false,
  itinerary_content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS trips_user_id_idx ON public.trips (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS trips_share_token_idx
  ON public.trips (share_token)
  WHERE share_token IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.trips TO authenticated;
GRANT ALL ON public.trips TO service_role;
ALTER TABLE public.trips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own trips" ON public.trips;
CREATE POLICY "Users manage own trips"
  ON public.trips
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP TRIGGER IF EXISTS update_trips_updated_at ON public.trips;
CREATE TRIGGER update_trips_updated_at
  BEFORE UPDATE ON public.trips
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 4. Tabela de mensagens da conversa por viagem
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  trip_id UUID NOT NULL REFERENCES public.trips(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_trip_id_created_at_idx
  ON public.messages (trip_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own trip messages" ON public.messages;
CREATE POLICY "Users manage own trip messages"
  ON public.messages
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.trips t
      WHERE t.id = trip_id AND t.user_id = (SELECT auth.uid())
    )
  );

-- 5. Perfil persistente do viajante (preferências e programas de milhas)
CREATE TABLE IF NOT EXISTS public.traveler_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  defaults JSONB NOT NULL DEFAULT '{}'::jsonb,
  miles_programs JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.traveler_profiles TO authenticated;
GRANT ALL ON public.traveler_profiles TO service_role;
ALTER TABLE public.traveler_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own profile" ON public.traveler_profiles;
CREATE POLICY "Users manage own profile"
  ON public.traveler_profiles
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP TRIGGER IF EXISTS update_traveler_profiles_updated_at ON public.traveler_profiles;
CREATE TRIGGER update_traveler_profiles_updated_at
  BEFORE UPDATE ON public.traveler_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 6. Cache de fotos e coordenadas do Google Places
CREATE TABLE IF NOT EXISTS public.place_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query TEXT NOT NULL UNIQUE,
  google_place_id TEXT,
  photo_url TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.place_photos TO anon;
GRANT SELECT ON public.place_photos TO authenticated;
GRANT ALL ON public.place_photos TO service_role;
ALTER TABLE public.place_photos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "place_photos_select_all" ON public.place_photos;
CREATE POLICY "place_photos_select_all"
  ON public.place_photos
  FOR SELECT
  USING (true);

-- 7. Bucket privado no Storage para cache de fotos (acesso via URL assinada)
INSERT INTO storage.buckets (id, name, public)
VALUES ('place-photos', 'place-photos', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "place_photos_bucket_public_read" ON storage.objects;

-- 8. Medição do funil (gravado exclusivamente no servidor via service_role)
CREATE TABLE IF NOT EXISTS public.funnel_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  session_id TEXT NOT NULL,
  step TEXT NOT NULL,
  trip_id UUID REFERENCES public.trips(id) ON DELETE SET NULL,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS funnel_events_step_created_idx
  ON public.funnel_events (step, created_at);
CREATE INDEX IF NOT EXISTS funnel_events_session_idx
  ON public.funnel_events (session_id);
CREATE INDEX IF NOT EXISTS funnel_events_trip_id_idx
  ON public.funnel_events (trip_id);

GRANT ALL ON public.funnel_events TO service_role;
ALTER TABLE public.funnel_events ENABLE ROW LEVEL SECURITY;
