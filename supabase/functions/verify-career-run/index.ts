// ============================================================================
// Edge Function: verify-career-run
// ----------------------------------------------------------------------------
// Verificación AUTORITATIVA (Nivel 1) de una run de Modo Carrera. Nunca se
// ejecuta contra Supabase desde este repositorio: se despliega manualmente
// (`supabase functions deploy verify-career-run`).
//
// Flujo:
//   1. Autentica al usuario con su JWT (invitado anónimo o Google).
//   2. Lee el body JSON con límite REAL de bytes en streaming.
//   3. verifyCareerRunServer (src/core/verification.ts): valida semilla RUN-*,
//      RULES_VERSION, CONTENT_VERSION, límite de decisiones, rejuega la run de
//      forma determinista y exige fase final GAME_OVER o PROMOTED (división >= 4).
//   4. Lee manager_name y country desde public.profiles (nunca confía en el cliente)
//      y persiste con la RPC submit_career_run_verified (solo service_role).
//
// Respuesta: siempre HTTP 200 con JSON para resultados de negocio:
//   { ok: true,  status: 'NEW_PERSONAL_BEST' | 'NOT_PERSONAL_BEST', accepted, isPersonalBest, row }
//   { ok: false, errorCode: 'CAREER_SEED_INVALID' | 'REPLAY_INVALID' | ..., message }
// Errores de autenticación / infraestructura devuelven 4xx / 5xx.
//
// Nota Deno: ../_shared/core-verifier.bundle.js se genera con `npm run build:verify-fn`
// desde src/core/verification.ts y lo comparten verify-daily-run y verify-career-run.
// Esta carpeta está excluida de tsconfig (proyecto Vite).
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyCareerRunServer } from '../_shared/core-verifier.bundle.js';
import {
  getCorsHeaders,
  json,
  MAX_BODY_BYTES,
  readJsonBodyWithLimit,
} from '../_shared/http.ts';

Deno.serve(async (req: Request): Promise<Response> => {
  const respond = (body: unknown, status = 200): Response => json(body, status, req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return respond({ ok: false, errorCode: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return respond({ ok: false, errorCode: 'SERVER_MISCONFIGURED', message: 'Missing env.' }, 500);
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Autenticación ---------------------------------------------------------
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return respond({ ok: false, errorCode: 'AUTH_REQUIRED', message: 'Missing JWT.' }, 401);
  }
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData?.user) {
    return respond({ ok: false, errorCode: 'AUTH_REQUIRED', message: 'Invalid JWT.' }, 401);
  }
  const userId = userData.user.id;

  // 2. Cuerpo (con límite real de bytes en streaming) ------------------------
  const parsedBody = await readJsonBodyWithLimit(req, MAX_BODY_BYTES);
  if (!parsedBody.ok) {
    return respond(
      { ok: false, errorCode: parsedBody.errorCode, message: parsedBody.message },
      parsedBody.status
    );
  }
  const bodyObj = parsedBody.data as Record<string, unknown> | null;
  const replay = bodyObj && typeof bodyObj === 'object' ? bodyObj.careerReplay : null;
  if (!replay || typeof replay !== 'object') {
    return respond({ ok: false, errorCode: 'BAD_REQUEST', message: 'careerReplay missing.' }, 400);
  }

  // 3. Verificación determinista ---------------------------------------------
  const result = verifyCareerRunServer(
    replay as Parameters<typeof verifyCareerRunServer>[0]
  );
  if (!result.ok || !result.verification) {
    return respond({
      ok: false,
      errorCode: result.errorCode,
      message: result.message,
    });
  }

  // 4. Perfil de confianza (nombre y país NO vienen del cliente) -------------
  const { data: profile } = await admin
    .from('profiles')
    .select('manager_name, country')
    .eq('id', userId)
    .maybeSingle();

  const summary = result.verification.resumenVerificado;
  const finalDivision = Math.max(
    1,
    Math.round(result.verification.finalRunState?.division ?? 1),
    Math.round(summary.divisionesSuperadas) + 1
  );

  const { data: rpcData, error: rpcError } = await admin.rpc('submit_career_run_verified', {
    p_user_id: userId,
    p_manager_name: profile?.manager_name ?? 'Míster_Invitado',
    p_country: profile?.country ?? 'ES',
    p_division_reached: finalDivision,
    p_matches_won: Math.max(0, Math.round(summary.partidosGanados)),
    p_total_score: summary.peligroAcumulado,
    p_verified_hash: result.verification.hashCriptografico,
    p_rules_version: result.verification.versionReglas,
  });
  if (rpcError || !rpcData) {
    return respond(
      { ok: false, errorCode: 'PERSISTENCE_FAILED', message: rpcError?.message ?? 'RPC failed.' },
      500
    );
  }

  const payload = rpcData as {
    accepted: boolean;
    is_personal_best: boolean;
    row: Record<string, unknown>;
  };
  return respond({
    ok: true,
    status: payload.is_personal_best ? 'NEW_PERSONAL_BEST' : 'NOT_PERSONAL_BEST',
    accepted: Boolean(payload.accepted),
    isPersonalBest: Boolean(payload.is_personal_best),
    row: payload.row,
  });
});
