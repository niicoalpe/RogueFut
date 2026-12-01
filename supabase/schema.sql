-- ============================================================================
-- RogueFut — Esquema Canónico Supabase (PostgreSQL + RLS + RPCs)
-- ============================================================================
-- Consolidado con:
--   - migrate_career_unique_best_run.sql
--   - migrate_daily_server_verification.sql
--   - migrate_daily_community_stats.sql
--   - migrate_public_manager_profile.sql
--   - migrate_career_rules_version_and_profile_season.sql
--
-- Seguridad anti-trampa:
--   - El cliente NO tiene permiso de INSERT directo sobre public.runs.
--   - Las runs DAILY se verifican en la Edge Function `verify-daily-run` y se
--     insertan únicamente vía `submit_daily_run_verified` (service_role).
--   - Las runs CAREER se escriben únicamente vía `submit_career_run`
--     (SECURITY DEFINER, 1 mejor run por usuario).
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
  rules_version text,
  catalog_version integer,
  mutator_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT runs_daily_date_mode_check CHECK (
    (mode = 'DAILY' AND daily_date IS NOT NULL)
    OR (mode = 'CAREER' AND daily_date IS NULL)
  )
);

ALTER TABLE public.runs
  ADD COLUMN IF NOT EXISTS rules_version text,
  ADD COLUMN IF NOT EXISTS catalog_version integer,
  ADD COLUMN IF NOT EXISTS mutator_id text;

-- 3. Índices de unicidad y rankings
CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_daily_per_user_day_idx
  ON public.runs (user_id, daily_date)
  WHERE mode = 'DAILY';

CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_career_per_user_idx
  ON public.runs (user_id)
  WHERE mode = 'CAREER';

CREATE INDEX IF NOT EXISTS runs_ranking_daily_idx
  ON public.runs (daily_date, division_reached DESC, matches_won DESC, total_score DESC, created_at ASC)
  WHERE mode = 'DAILY';

CREATE INDEX IF NOT EXISTS runs_ranking_world_idx
  ON public.runs (division_reached DESC, total_score DESC, matches_won DESC, created_at ASC)
  WHERE mode = 'CAREER';

CREATE INDEX IF NOT EXISTS runs_ranking_national_idx
  ON public.runs (country, division_reached DESC, total_score DESC, matches_won DESC, created_at ASC)
  WHERE mode = 'CAREER';

CREATE INDEX IF NOT EXISTS runs_user_id_created_at_idx
  ON public.runs (user_id, created_at DESC);

-- 4. Seguridad Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.runs ENABLE ROW LEVEL SECURITY;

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

DROP POLICY IF EXISTS "runs_select_public" ON public.runs;
CREATE POLICY "runs_select_public"
  ON public.runs
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- Sin política INSERT directa: las runs solo se insertan vía RPC/Edge Function
DROP POLICY IF EXISTS "runs_insert_own" ON public.runs;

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

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

GRANT SELECT ON public.runs TO anon, authenticated;
REVOKE INSERT ON public.runs FROM authenticated, anon;
GRANT UPDATE (manager_name, country) ON public.runs TO authenticated;

-- 6. Reloj autoritativo del servidor
CREATE OR REPLACE FUNCTION public.get_server_utc_now()
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$
  SELECT now();
$$;

REVOKE ALL ON FUNCTION public.get_server_utc_now() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_server_utc_now() TO anon, authenticated, service_role;

-- 7. RPC SECURITY DEFINER para guardar la mejor run CAREER por jugador
DROP FUNCTION IF EXISTS public.submit_career_run(text, text, integer, integer, double precision, text);

CREATE OR REPLACE FUNCTION public.submit_career_run(
  p_manager_name text,
  p_country text,
  p_division_reached integer,
  p_matches_won integer,
  p_total_score double precision,
  p_verified_hash text DEFAULT NULL,
  p_rules_version text DEFAULT NULL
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
  v_rules_version text;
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

  v_rules_version := nullif(left(btrim(coalesce(p_rules_version, '')), 32), '');

  PERFORM pg_advisory_xact_lock(hashtextextended(v_user_id::text || ':CAREER', 0));

  SELECT r.* INTO v_existing
  FROM public.runs r
  WHERE r.user_id = v_user_id
    AND r.mode = 'CAREER'
  LIMIT 1;

  IF NOT FOUND THEN
    INSERT INTO public.runs (
      user_id, manager_name, country, mode,
      division_reached, matches_won, total_score, verified_hash, daily_date,
      rules_version, created_at
    )
    VALUES (
      v_user_id, v_manager_name, v_country, 'CAREER',
      p_division_reached, p_matches_won, v_score, p_verified_hash, NULL,
      v_rules_version, v_now
    )
    RETURNING * INTO v_row;

    RETURN QUERY SELECT
      true, true,
      v_row.id, v_row.user_id, v_row.manager_name, v_row.country, v_row.mode,
      v_row.division_reached, v_row.matches_won, v_row.total_score,
      v_row.verified_hash, v_row.daily_date, v_row.created_at;
    RETURN;
  END IF;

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
      rules_version = coalesce(v_rules_version, r.rules_version),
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

REVOKE ALL ON FUNCTION public.submit_career_run(text, text, integer, integer, double precision, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_career_run(text, text, integer, integer, double precision, text, text) TO authenticated;

-- 8. RPC SECURITY DEFINER para inserción verificada del Reto Diario (solo service_role)
CREATE OR REPLACE FUNCTION public.submit_daily_run_verified(
  p_user_id uuid,
  p_manager_name text,
  p_country text,
  p_division_reached integer,
  p_matches_won integer,
  p_total_score double precision,
  p_verified_hash text,
  p_daily_date date,
  p_rules_version text,
  p_catalog_version integer,
  p_mutator_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'UTC')::date;
  v_manager_name text;
  v_country text;
  v_score double precision;
  v_row public.runs%ROWTYPE;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id required' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users u WHERE u.id = p_user_id) THEN
    RAISE EXCEPTION 'Unknown user' USING ERRCODE = '22023';
  END IF;

  IF p_daily_date IS NULL OR p_daily_date > v_today OR p_daily_date < v_today - 1 THEN
    RAISE EXCEPTION 'Invalid daily_date' USING ERRCODE = '22023';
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

  IF p_verified_hash IS NULL OR p_verified_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid verified_hash' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.runs (
    user_id, manager_name, country, mode,
    division_reached, matches_won, total_score, verified_hash, daily_date,
    rules_version, catalog_version, mutator_id
  )
  VALUES (
    p_user_id, v_manager_name, v_country, 'DAILY',
    p_division_reached, p_matches_won, v_score, p_verified_hash, p_daily_date,
    p_rules_version, p_catalog_version, p_mutator_id
  )
  ON CONFLICT (user_id, daily_date) WHERE mode = 'DAILY' DO NOTHING
  RETURNING * INTO v_row;

  IF FOUND THEN
    RETURN jsonb_build_object('inserted', true, 'row', to_jsonb(v_row));
  END IF;

  SELECT r.* INTO v_row
  FROM public.runs r
  WHERE r.user_id = p_user_id
    AND r.mode = 'DAILY'
    AND r.daily_date = p_daily_date
  LIMIT 1;

  RETURN jsonb_build_object('inserted', false, 'row', to_jsonb(v_row));
END;
$$;

REVOKE ALL ON FUNCTION public.submit_daily_run_verified(
  uuid, text, text, integer, integer, double precision, text, date, text, integer, text
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_daily_run_verified(
  uuid, text, text, integer, integer, double precision, text, date, text, integer, text
) TO service_role;

-- 9. RPC estadísticas agregadas de comunidad del Reto Diario
CREATE OR REPLACE FUNCTION public.get_daily_community_stats(
  p_daily_date date DEFAULT (now() AT TIME ZONE 'UTC')::date
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_date date := coalesce(p_daily_date, (now() AT TIME ZONE 'UTC')::date);
  v_min_sample CONSTANT integer := 30;
  v_total integer := 0;
  v_reached_boss_pct numeric;
  v_reached_final_boss_pct numeric;
  v_death_by_match jsonb := '[]'::jsonb;
BEGIN
  SELECT count(*)::integer
  INTO v_total
  FROM public.runs r
  WHERE r.mode = 'DAILY'
    AND r.daily_date = v_date
    AND r.verified_hash IS NOT NULL;

  IF v_total < v_min_sample THEN
    RETURN jsonb_build_object(
      'daily_date', v_date,
      'verified_runs', v_total,
      'min_sample_size', v_min_sample,
      'has_enough_data', false,
      'reached_boss_pct', NULL,
      'reached_final_boss_pct', NULL,
      'death_by_match', '[]'::jsonb
    );
  END IF;

  SELECT
    round((count(*) FILTER (WHERE r.matches_won >= 2) * 100.0) / v_total, 1),
    round((count(*) FILTER (WHERE r.matches_won >= 14) * 100.0) / v_total, 1)
  INTO v_reached_boss_pct, v_reached_final_boss_pct
  FROM public.runs r
  WHERE r.mode = 'DAILY'
    AND r.daily_date = v_date
    AND r.verified_hash IS NOT NULL;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'match', b.match_bucket,
        'pct', b.pct
      )
      ORDER BY b.match_bucket ASC
    ),
    '[]'::jsonb
  )
  INTO v_death_by_match
  FROM (
    SELECT
      LEAST(r.matches_won + 1, 16)::integer AS match_bucket,
      round((count(*) * 100.0) / v_total, 1) AS pct
    FROM public.runs r
    WHERE r.mode = 'DAILY'
      AND r.daily_date = v_date
      AND r.verified_hash IS NOT NULL
    GROUP BY LEAST(r.matches_won + 1, 16)
  ) b;

  RETURN jsonb_build_object(
    'daily_date', v_date,
    'verified_runs', v_total,
    'min_sample_size', v_min_sample,
    'has_enough_data', true,
    'reached_boss_pct', v_reached_boss_pct,
    'reached_final_boss_pct', v_reached_final_boss_pct,
    'death_by_match', coalesce(v_death_by_match, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_daily_community_stats(date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_daily_community_stats(date) TO anon, authenticated;

-- 10. RPC perfil público agregado de mánager
CREATE OR REPLACE FUNCTION public.get_public_manager_profile(
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'UTC')::date;
  v_season_start timestamptz := timestamptz '2026-11-23T00:00:00Z';
  v_manager_name text;
  v_country text;

  v_career_best_score numeric := 0;
  v_career_max_division integer := 0;
  v_career_max_matches_won integer := 0;
  v_career_total_runs integer := 0;

  v_daily_best_score numeric := 0;
  v_daily_best_matches_won integer := 0;
  v_daily_best_division_reached integer := 0;
  v_daily_total_played integer := 0;
  v_daily_current_streak integer := 0;
  v_daily_best_streak integer := 0;

  v_recent_daily jsonb := '[]'::jsonb;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT p.manager_name, p.country
  INTO v_manager_name, v_country
  FROM public.profiles p
  WHERE p.id = p_user_id
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT r.manager_name, r.country
    INTO v_manager_name, v_country
    FROM public.runs r
    WHERE r.user_id = p_user_id
    ORDER BY r.created_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
      RETURN NULL;
    END IF;
  END IF;

  SELECT
    coalesce(round(max(r.total_score)::numeric, 2), 0),
    coalesce(max(r.division_reached), 0)::integer,
    coalesce(max(r.matches_won), 0)::integer,
    count(*)::integer
  INTO
    v_career_best_score,
    v_career_max_division,
    v_career_max_matches_won,
    v_career_total_runs
  FROM public.runs r
  WHERE r.user_id = p_user_id
    AND r.mode = 'CAREER'
    AND r.created_at >= v_season_start;

  SELECT
    coalesce(round(max(r.total_score)::numeric, 2), 0),
    count(DISTINCT r.daily_date)::integer
  INTO
    v_daily_best_score,
    v_daily_total_played
  FROM public.runs r
  WHERE r.user_id = p_user_id
    AND r.mode = 'DAILY'
    AND r.verified_hash IS NOT NULL
    AND r.daily_date IS NOT NULL;

  IF v_daily_total_played > 0 THEN
    SELECT
      r.matches_won::integer,
      r.division_reached::integer
    INTO
      v_daily_best_matches_won,
      v_daily_best_division_reached
    FROM public.runs r
    WHERE r.user_id = p_user_id
      AND r.mode = 'DAILY'
      AND r.verified_hash IS NOT NULL
      AND r.daily_date IS NOT NULL
    ORDER BY
      r.division_reached DESC,
      r.matches_won DESC,
      r.total_score DESC,
      r.created_at ASC
    LIMIT 1;

    WITH distinct_days AS (
      SELECT DISTINCT r.daily_date
      FROM public.runs r
      WHERE r.user_id = p_user_id
        AND r.mode = 'DAILY'
        AND r.verified_hash IS NOT NULL
        AND r.daily_date IS NOT NULL
    ),
    grouped AS (
      SELECT
        d.daily_date,
        d.daily_date - (row_number() OVER (ORDER BY d.daily_date ASC))::integer AS grp
      FROM distinct_days d
    ),
    streaks AS (
      SELECT
        count(*)::integer AS streak_len,
        max(g.daily_date) AS end_date
      FROM grouped g
      GROUP BY g.grp
    )
    SELECT
      coalesce(
        max(s.streak_len) FILTER (
          WHERE s.end_date >= (v_today - 1)
            AND s.end_date <= v_today
        ),
        0
      )::integer,
      coalesce(max(s.streak_len), 0)::integer
    INTO
      v_daily_current_streak,
      v_daily_best_streak
    FROM streaks s;

    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'daily_date', h.daily_date,
          'mutator_id', h.mutator_id,
          'matches_won', h.matches_won,
          'division_reached', h.division_reached,
          'total_score', h.total_score
        )
        ORDER BY h.daily_date DESC, h.created_at DESC
      ),
      '[]'::jsonb
    )
    INTO v_recent_daily
    FROM (
      SELECT
        r.daily_date,
        r.mutator_id,
        r.matches_won::integer AS matches_won,
        r.division_reached::integer AS division_reached,
        round(r.total_score::numeric, 2) AS total_score,
        r.created_at
      FROM public.runs r
      WHERE r.user_id = p_user_id
        AND r.mode = 'DAILY'
        AND r.verified_hash IS NOT NULL
        AND r.daily_date IS NOT NULL
      ORDER BY r.daily_date DESC, r.created_at DESC
      LIMIT 5
    ) h;
  END IF;

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'manager_name', v_manager_name,
    'country', v_country,
    'career', jsonb_build_object(
      'best_score', v_career_best_score,
      'max_division', v_career_max_division,
      'max_matches_won', v_career_max_matches_won,
      'total_runs', v_career_total_runs
    ),
    'daily', jsonb_build_object(
      'best_score', v_daily_best_score,
      'best_matches_won', v_daily_best_matches_won,
      'best_division_reached', v_daily_best_division_reached,
      'total_played', v_daily_total_played,
      'current_streak', v_daily_current_streak,
      'best_streak', v_daily_best_streak
    ),
    'recent_daily', coalesce(v_recent_daily, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_manager_profile(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_manager_profile(uuid) TO anon, authenticated;
