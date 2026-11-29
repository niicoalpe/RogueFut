-- ============================================================================
-- RogueFut — Migración: perfil público agregado de mánager
-- ============================================================================
-- NO se ejecuta automáticamente. Revisar y aplicar manualmente (SQL editor / CLI).
--
-- Privacidad y seguridad:
--   - NO abre ni modifica permisos SELECT ni políticas RLS sobre public.profiles
--     ni sobre public.runs.
--   - Nunca devuelve email, datos privados ni verified_hash.
--   - Devuelve ÚNICAMENTE datos públicos agregados de p_user_id:
--       * user_id, manager_name, country (profiles con fallback a runs)
--       * Resumen de Carrera (mode = 'CAREER')
--       * Resumen de Reto Diario (mode = 'DAILY' AND verified_hash IS NOT NULL),
--         incluyendo racha actual (activa si jugó hoy o ayer UTC) y mejor racha
--         histórica calculadas sobre fechas daily_date UTC consecutivas
--       * Últimos 5 retos diarios verificados (sin verified_hash)
-- ============================================================================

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

  -- 1. Identidad pública (profiles con fallback a la run más reciente)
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

  -- 2. Resumen de Carrera (mode = 'CAREER')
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
    AND r.mode = 'CAREER';

  -- 3. Resumen de Reto Diario (solo verificadas: mode = 'DAILY' AND verified_hash IS NOT NULL)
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

    -- Rachas sobre fechas daily_date UTC distintas consecutivas (gaps-and-islands)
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

    -- 4. Historial breve: últimos 5 retos diarios verificados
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
