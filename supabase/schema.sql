-- ============================================================================
-- RogueFut Arcade V1 — Esquema Supabase (PostgreSQL + RLS)
-- ============================================================================
-- Nota de seguridad anti-trampa:
-- La verificación determinista (verifyRun en src/core/verification.ts) debe
-- repetirse en el servidor (por ejemplo, mediante una Supabase Edge Function)
-- antes de aceptar o certificar una run en producción.
-- ============================================================================

-- 1. Tabla de perfiles de míster
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  manager_name text NOT NULL DEFAULT 'Míster_Invitado'
    CHECK (char_length(btrim(manager_name)) BETWEEN 2 AND 24),
  country text NOT NULL DEFAULT 'ES'
    CHECK (country ~ '^[A-Z]{2}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Tabla de runs registradas (Modo Reto Diario y Carrera)
CREATE TABLE IF NOT EXISTS public.runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  manager_name text NOT NULL
    CHECK (char_length(btrim(manager_name)) BETWEEN 2 AND 24),
  country text NOT NULL
    CHECK (country ~ '^[A-Z]{2}$'),
  mode text NOT NULL
    CHECK (mode IN ('DAILY', 'CAREER')),
  division_reached integer NOT NULL
    CHECK (division_reached >= 1),
  matches_won integer NOT NULL
    CHECK (matches_won >= 0),
  total_score double precision NOT NULL
    CHECK (total_score >= 0),
  verified_hash text
    CHECK (verified_hash IS NULL OR verified_hash ~ '^[0-9a-f]{64}$'),
  daily_date date,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT runs_daily_date_mode_check CHECK (
    (mode = 'DAILY' AND daily_date IS NOT NULL)
    OR (mode = 'CAREER' AND daily_date IS NULL)
  )
);

-- 3. Índices de unicidad y rankings
-- Una única run DAILY por usuario y día UTC
CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_daily_per_user_day_idx
  ON public.runs (user_id, daily_date)
  WHERE mode = 'DAILY';

-- Índice para ranking diario
CREATE INDEX IF NOT EXISTS runs_ranking_daily_idx
  ON public.runs (daily_date, division_reached DESC, matches_won DESC, total_score DESC, created_at ASC)
  WHERE mode = 'DAILY';

-- Índice para ranking mundial (Carrera)
CREATE INDEX IF NOT EXISTS runs_ranking_world_idx
  ON public.runs (division_reached DESC, total_score DESC, matches_won DESC, created_at ASC)
  WHERE mode = 'CAREER';

-- Índice para ranking nacional (Carrera por país)
CREATE INDEX IF NOT EXISTS runs_ranking_national_idx
  ON public.runs (country, division_reached DESC, total_score DESC, matches_won DESC, created_at ASC)
  WHERE mode = 'CAREER';

-- Índice auxiliar por usuario
CREATE INDEX IF NOT EXISTS runs_user_id_created_at_idx
  ON public.runs (user_id, created_at DESC);

-- 4. Seguridad Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.runs ENABLE ROW LEVEL SECURITY;

-- Políticas de profiles: cada usuario autenticado (invitado anónimo o Google)
-- solo puede leer, crear y actualizar su propio perfil (id = auth.uid()).
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Políticas de runs:
-- Lectura pública de rankings para anon y authenticated.
DROP POLICY IF EXISTS "runs_select_public" ON public.runs;
CREATE POLICY "runs_select_public"
  ON public.runs
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Escritura de runs solo para authenticated y únicamente sobre sus propias filas (user_id = auth.uid()).
DROP POLICY IF EXISTS "runs_insert_own" ON public.runs;
CREATE POLICY "runs_insert_own"
  ON public.runs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "runs_update_own" ON public.runs;
CREATE POLICY "runs_update_own"
  ON public.runs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 5. Permisos explícitos (GRANT)
REVOKE ALL ON public.profiles FROM PUBLIC, anon;
REVOKE ALL ON public.runs FROM PUBLIC, anon;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Perfiles: solo lectura/escritura del propio usuario autenticado
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

-- Rankings/Runs: lectura para anon y authenticated; inserción y actualización de nombre/país solo para authenticated
GRANT SELECT ON public.runs TO anon, authenticated;
GRANT INSERT ON public.runs TO authenticated;
GRANT UPDATE (manager_name, country) ON public.runs TO authenticated;
