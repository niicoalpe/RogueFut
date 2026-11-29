-- ============================================================================
-- RogueFut — Migración: estadísticas agregadas de comunidad del Reto Diario
-- ============================================================================
-- NO se ejecuta automáticamente. Revisar y aplicar manualmente (SQL editor / CLI).
--
-- Privacidad y seguridad:
--   - NO abre ni modifica permisos SELECT ni políticas RLS sobre public.runs.
--   - Devuelve ÚNICAMENTE datos agregados para la fecha UTC indicada (nunca filas
--     individuales, user_id, manager_name, country ni hashes de otros usuarios).
--   - Solo contabiliza runs DAILY verificadas (verified_hash IS NOT NULL).
--   - Si hay menos de 30 partidas verificadas ese día, NO expone porcentajes ni
--     distribución de muerte por partido (solo el conteo y has_enough_data=false).
-- ============================================================================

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

  -- Partido de eliminación = LEAST(matches_won + 1, 16) (16 representa 16+ en Modo Infinito)
  -- Jefe 1ª división (3ª Div.): Partido 3 -> matches_won >= 2
  -- Jefe Final (Olimpo Continental, Div. 4): Partido 15 -> matches_won >= 14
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
