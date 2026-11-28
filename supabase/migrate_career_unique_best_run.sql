-- ============================================================================
-- Migración Supabase: una sola mejor run de Carrera (CAREER) por jugador
-- ============================================================================
-- IMPORTANTE:
-- 1. Haz primero una copia de seguridad (backup / snapshot) en Supabase antes
--    de ejecutar cualquier borrado.
-- 2. Ejecuta los pasos en el orden indicado: (a) -> (b) -> (c) -> (d).
--    El paso (a) es solo de lectura (SELECT) para inspeccionar las filas que
--    se eliminarían en el paso (b).
-- ============================================================================


-- ============================================================================
-- PASO (a): VISTA PREVIA (SOLO LECTURA) — Qué filas duplicadas se borrarían
-- ============================================================================
-- Criterio de mejor run por jugador (user_id):
--   1. Se priorizan las runs de la temporada actual de muerte súbita
--      (created_at >= '2026-11-23T00:00:00Z') para no perder marcas vigentes
--      frente a runs heredadas de temporadas anteriores.
--   2. division_reached DESC
--   3. total_score DESC
--   4. matches_won DESC
--   5. created_at ASC (en empate exacto prevalece la más antigua)
--   6. id ASC (desempate determinista final)
--
-- Las filas con rn = 1 son las que se CONSERVAN; las filas con rn > 1 son las
-- duplicadas que se BORRARÁN en el paso (b).
-- ============================================================================

WITH ranked_career AS (
  SELECT
    id,
    user_id,
    manager_name,
    country,
    division_reached,
    matches_won,
    total_score,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY
        CASE WHEN created_at >= timestamptz '2026-11-23T00:00:00Z' THEN 0 ELSE 1 END ASC,
        division_reached DESC,
        total_score DESC,
        matches_won DESC,
        created_at ASC,
        id ASC
    ) AS rn
  FROM public.runs
  WHERE mode = 'CAREER'
)
SELECT
  id AS duplicate_row_id,
  user_id,
  manager_name,
  country,
  division_reached,
  matches_won,
  total_score,
  created_at,
  rn AS rank_within_user
FROM ranked_career
WHERE rn > 1
ORDER BY user_id, rn;


-- ============================================================================
-- PASO (b): BORRADO DE DUPLICADAS (ejecutar solo tras revisar el paso (a))
-- ============================================================================
-- Elimina todas las filas CAREER con rn > 1, dejando únicamente la mejor run
-- de cada jugador.
-- ============================================================================

WITH ranked_career AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id
      ORDER BY
        CASE WHEN created_at >= timestamptz '2026-11-23T00:00:00Z' THEN 0 ELSE 1 END ASC,
        division_reached DESC,
        total_score DESC,
        matches_won DESC,
        created_at ASC,
        id ASC
    ) AS rn
  FROM public.runs
  WHERE mode = 'CAREER'
)
DELETE FROM public.runs r
USING ranked_career rc
WHERE r.id = rc.id
  AND rc.rn > 1;


-- ============================================================================
-- PASO (c): ÍNDICE ÚNICO POR USUARIO PARA CARRERA
-- ============================================================================
-- Garantiza a nivel de base de datos una única run CAREER por jugador,
-- en el mismo estilo que runs_unique_daily_per_user_day_idx.
-- ============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_career_per_user_idx
  ON public.runs (user_id)
  WHERE mode = 'CAREER';


-- ============================================================================
-- PASO (d): FUNCIÓN SQL (SECURITY DEFINER) Y PERMISOS
-- ============================================================================
-- Compara e inserta o reemplaza la mejor run CAREER del jugador autenticado
-- (auth.uid()), manteniendo intacta la restricción de que el cliente no puede
-- modificar puntuaciones directamente en la tabla public.runs.
-- ============================================================================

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
