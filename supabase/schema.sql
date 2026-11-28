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

-- Una única run CAREER por usuario (solo se conserva su mejor marca)
CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_career_per_user_idx
  ON public.runs (user_id)
  WHERE mode = 'CAREER';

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

-- Rankings/Runs: lectura para anon y authenticated; inserción y actualización de nombre/país solo para authenticated.
-- El cliente sigue sin poder modificar puntuaciones directamente en la tabla.
GRANT SELECT ON public.runs TO anon, authenticated;
GRANT INSERT ON public.runs TO authenticated;
GRANT UPDATE (manager_name, country) ON public.runs TO authenticated;

-- 6. Función RPC SECURITY DEFINER para guardar la mejor run CAREER por jugador
-- Compara la run entrante frente a la mejor existente según el criterio oficial:
--   division_reached DESC, total_score DESC, matches_won DESC, created_at ASC
-- Solo inserta o reemplaza si mejora la marca existente (o si la previa es anterior a la temporada actual).
CREATE OR REPLACE FUNCTION public.submit_career_run(
  p_manager_name text,
  p_country text,
  p_division_reached integer,
  p_matches_won integer,
  p_total_score double precision,
  p_verified_hash text DEFAULT NULL
)
RETURNS TABLE (
  accepted boolean,
  is_personal_best boolean,
  id uuid,
  user_id uuid,
  manager_name text,
  country text,
  mode text,
  division_reached integer,
  matches_won integer,
  total_score double precision,
  verified_hash text,
  daily_date date,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_manager_name text;
  v_country text;
  v_score double precision;
  v_now timestamptz := now();
  v_season_start timestamptz := timestamptz '2026-11-23T00:00:00Z';
  v_existing public.runs%ROWTYPE;
  v_row public.runs%ROWTYPE;
  v_is_better boolean := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  v_manager_name := left(regexp_replace(btrim(coalesce(p_manager_name, '')), '\s+', ' ', 'g'), 24);
  IF char_length(v_manager_name) < 2 THEN
    v_manager_name := 'Míster_Invitado';
  END IF;

  v_country := upper(btrim(coalesce(p_country, 'ES')));
  IF v_country !~ '^[A-Z]{2}$' THEN
    v_country := 'ES';
  END IF;

  IF p_division_reached IS NULL OR p_division_reached < 1 THEN
    RAISE EXCEPTION 'Invalid division_reached' USING ERRCODE = '22023';
  END IF;
  IF p_matches_won IS NULL OR p_matches_won < 0 THEN
    RAISE EXCEPTION 'Invalid matches_won' USING ERRCODE = '22023';
  END IF;
  IF p_total_score IS NULL
     OR p_total_score < 0
     OR p_total_score = 'NaN'::double precision
     OR p_total_score = 'Infinity'::double precision THEN
    RAISE EXCEPTION 'Invalid total_score' USING ERRCODE = '22023';
  END IF;
  v_score := round((p_total_score)::numeric, 2)::double precision;

  IF p_verified_hash IS NOT NULL AND p_verified_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid verified_hash' USING ERRCODE = '22023';
  END IF;

  -- Serializa envíos concurrentes del mismo jugador
  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':CAREER', 0));

  SELECT r.* INTO v_existing
  FROM public.runs r
  WHERE r.user_id = v_user_id
    AND r.mode = 'CAREER'
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.runs (
      user_id, manager_name, country, mode,
      division_reached, matches_won, total_score, verified_hash, daily_date, created_at
    )
    VALUES (
      v_user_id, v_manager_name, v_country, 'CAREER',
      p_division_reached, p_matches_won, v_score, p_verified_hash, NULL, v_now
    )
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
      true, true,
      v_row.id, v_row.user_id, v_row.manager_name, v_row.country, v_row.mode,
      v_row.division_reached, v_row.matches_won, v_row.total_score,
      v_row.verified_hash, v_row.daily_date, v_row.created_at;
    RETURN;
  END IF;

  -- Si la fila previa es anterior a la temporada actual de muerte súbita, se reemplaza;
  -- en caso contrario solo se reemplaza si supera estrictamente el criterio de orden.
  IF v_existing.created_at < v_season_start THEN
    v_is_better := true;
  ELSIF p_division_reached > v_existing.division_reached THEN
    v_is_better := true;
  ELSIF p_division_reached = v_existing.division_reached AND v_score > v_existing.total_score THEN
    v_is_better := true;
  ELSIF p_division_reached = v_existing.division_reached AND v_score = v_existing.total_score AND p_matches_won > v_existing.matches_won THEN
    v_is_better := true;
  ELSIF p_division_reached = v_existing.division_reached AND v_score = v_existing.total_score AND p_matches_won = v_existing.matches_won AND v_now < v_existing.created_at THEN
    v_is_better := true;
  ELSE
    v_is_better := false;
  END IF;

  IF v_is_better THEN
    UPDATE public.runs r
    SET
      manager_name = v_manager_name,
      country = v_country,
      division_reached = p_division_reached,
      matches_won = p_matches_won,
      total_score = v_score,
      verified_hash = p_verified_hash,
      created_at = v_now
    WHERE r.id = v_existing.id
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
      true, true,
      v_row.id, v_row.user_id, v_row.manager_name, v_row.country, v_row.mode,
      v_row.division_reached, v_row.matches_won, v_row.total_score,
      v_row.verified_hash, v_row.daily_date, v_row.created_at;
  ELSE
    RETURN QUERY SELECT
      false, false,
      v_existing.id, v_existing.user_id, v_existing.manager_name, v_existing.country, v_existing.mode,
      v_existing.division_reached, v_existing.matches_won, v_existing.total_score,
      v_existing.verified_hash, v_existing.daily_date, v_existing.created_at;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.submit_career_run(text, text, integer, integer, double precision, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_career_run(text, text, integer, integer, double precision, text) TO authenticated;

