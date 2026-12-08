-- ============================================================================
-- RogueFut — Migración de seguridad: revocar RPC legada submit_career_run
-- ============================================================================
-- NO se ejecuta automáticamente. Revisar y aplicar manualmente en Supabase
-- (SQL Editor o CLI) en instancias donde se hayan aplicado migraciones previas
-- (`migrate_career_unique_best_run.sql` o `migrate_career_rules_version_and_profile_season.sql`).
--
-- Motivo:
--   El cliente (`src/services/backend.ts`) ya envía todas las runs CAREER a la
--   Edge Function autoritativa `verify-career-run`, que persiste únicamente vía
--   `public.submit_career_run_verified` (restringida a `service_role`).
--   Revocar `EXECUTE` sobre `public.submit_career_run` para `PUBLIC`, `anon` y
--   `authenticated` impide que un cliente autenticado invoque la RPC antigua
--   directamente para saltar la verificación determinista del servidor.
-- ============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.submit_career_run(text,text,integer,integer,double precision,text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.submit_career_run(
      text, text, integer, integer, double precision, text
    ) FROM PUBLIC, anon, authenticated;
  END IF;

  IF to_regprocedure('public.submit_career_run(text,text,integer,integer,double precision,text,text)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.submit_career_run(
      text, text, integer, integer, double precision, text, text
    ) FROM PUBLIC, anon, authenticated;
  END IF;
END;
$$;
