-- ============================================================================
-- RogueFut — Migración: verificación EN SERVIDOR del Reto Diario
-- ============================================================================
-- NO se ejecuta automáticamente. Revisar y aplicar manualmente (SQL editor / CLI).
--
-- Qué hace:
--   1. Versiona la RPC get_server_utc_now() (reloj autoritativo del servidor).
--   2. Añade columnas de trazabilidad (rules_version, catalog_version, mutator_id).
--   3. Garantiza 1 intento DAILY por (user_id, daily_date) con índice único parcial
--      (no afecta a las runs CAREER).
--   4. Cierra el INSERT directo del cliente sobre public.runs.
--   5. Crea submit_daily_run_verified(...), invocable SOLO por service_role
--      (la Edge Function `verify-daily-run`).
--
-- Compatibilidad CAREER (verificado en src/services/backend.ts):
--   El cliente solo escribe runs CAREER vía supabase.rpc('submit_career_run'), que es
--   SECURITY DEFINER (se ejecuta con los privilegios del propietario de la función y
--   por tanto NO depende de los GRANT/POLICY de INSERT del rol authenticated).
--   Revocar el INSERT directo no rompe los rankings de carrera.
--   submit_career_run NO se toca en esta migración.
-- ============================================================================

-- 1. Reloj autoritativo del servidor -----------------------------------------
CREATE OR REPLACE FUNCTION public.get_server_utc_now()
RETURNS timestamptz
LANGUAGE sql
STABLE
AS $$
  SELECT now();
$$;

REVOKE ALL ON FUNCTION public.get_server_utc_now() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_server_utc_now() TO anon, authenticated, service_role;

-- 2. Columnas de trazabilidad (nullable: runs previas y CAREER no las usan) ----
ALTER TABLE public.runs
  ADD COLUMN IF NOT EXISTS rules_version text,
  ADD COLUMN IF NOT EXISTS catalog_version integer,
  ADD COLUMN IF NOT EXISTS mutator_id text;

-- 3. Un único intento DAILY por usuario y fecha UTC (índice parcial) ----------
CREATE UNIQUE INDEX IF NOT EXISTS runs_unique_daily_per_user_day_idx
  ON public.runs (user_id, daily_date)
  WHERE mode = 'DAILY';

-- 4. Cierre del INSERT directo desde el cliente --------------------------------
-- Las runs DAILY solo entran por submit_daily_run_verified (service_role) y las
-- CAREER por submit_career_run (SECURITY DEFINER).
DROP POLICY IF EXISTS "runs_insert_own" ON public.runs;
REVOKE INSERT ON public.runs FROM authenticated;
REVOKE INSERT ON public.runs FROM anon;

-- 5. Inserción verificada del Reto Diario -------------------------------------
-- p_daily_date lo calcula y valida la Edge Function (mismo dateKey que el mutador
-- derivado) para evitar desajustes justo a las 00:00:00 UTC; aquí solo se aplica
-- una comprobación de cordura (hoy o ayer UTC).
-- Devuelve jsonb: { "inserted": boolean, "row": <fila de public.runs> }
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

-- ----------------------------------------------------------------------------
-- Nota: si se vuelve a ejecutar supabase/schema.sql completo, este recreará la
-- política/GRANT de INSERT sobre public.runs. Tras ello, reaplicar el apartado 4.
-- ----------------------------------------------------------------------------
