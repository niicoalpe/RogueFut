// ============================================================================
// Edge Function: verify-daily-run
// ----------------------------------------------------------------------------
// Verificación AUTORITATIVA de una run del Reto Diario. Nunca se ejecuta contra
// Supabase desde este repositorio: se despliega manualmente (`supabase functions deploy`).
//
// Flujo:
//   1. Autentica al usuario con su JWT (invitado anónimo o Google).
//   2. Lee la hora UTC del servidor (RPC get_server_utc_now) => dateKey, mutador y
//      versión de catálogo se derivan SOLO de esa hora (nunca del cliente).
//   3. verifyDailyRunServer (src/core/verification.ts): rechazo estricto si la semilla
//      no es la del día UTC (DAILY_DATE_EXPIRED), comprueba RULES_VERSION / catálogo y
//      rejuega las decisiones con el motor determinista (ganchos + RNG aislado).
//   4. Inserta con la RPC submit_daily_run_verified (service_role) pasando el MISMO
//      dateKey validado como p_daily_date. El índice único parcial garantiza 1 intento
//      por usuario y día UTC.
//
// Respuesta: siempre HTTP 200 con JSON para resultados de negocio:
//   { ok: true,  status: 'DAILY_ACCEPTED' | 'DAILY_ALREADY_PLAYED', row }
//   { ok: false, errorCode: 'DAILY_DATE_EXPIRED' | ..., message }
// Errores de autenticación / infraestructura devuelven 4xx / 5xx.
//
// Nota Deno: core-verifier.bundle.js se genera con `npm run build:verify-fn` desde
// src/core/verification.ts para evitar imports relativos sin extensión en el bundler remoto.
// Esta carpeta está excluida de tsconfig (proyecto Vite).
// ============================================================================

import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyDailyRunServer } from './core-verifier.bundle.js';

const MAX_BODY_BYTES = 2_000_000;

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return json({ ok: false, errorCode: 'METHOD_NOT_ALLOWED', message: 'Use POST.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return json({ ok: false, errorCode: 'SERVER_MISCONFIGURED', message: 'Missing env.' }, 500);
  }
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Autenticación ---------------------------------------------------------
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    return json({ ok: false, errorCode: 'AUTH_REQUIRED', message: 'Missing JWT.' }, 401);
  }
  const { data: userData, error: userError } = await admin.auth.getUser(token);
  if (userError || !userData?.user) {
    return json({ ok: false, errorCode: 'AUTH_REQUIRED', message: 'Invalid JWT.' }, 401);
  }
  const userId = userData.user.id;

  // 2. Cuerpo ----------------------------------------------------------------
  const declaredLength = Number(req.headers.get('content-length') ?? '0');
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ ok: false, errorCode: 'PAYLOAD_TOO_LARGE', message: 'Body too large.' }, 413);
  }
  let replay: unknown;
  try {
    const body = await req.json();
    replay = body?.dailyReplay;
  } catch {
    return json({ ok: false, errorCode: 'BAD_REQUEST', message: 'Invalid JSON.' }, 400);
  }
  if (!replay || typeof replay !== 'object') {
    return json({ ok: false, errorCode: 'BAD_REQUEST', message: 'dailyReplay missing.' }, 400);
  }

  // 3. Hora autoritativa del servidor -----------------------------------------
  const { data: nowData, error: nowError } = await admin.rpc('get_server_utc_now');
  const serverNow = new Date(typeof nowData === 'string' ? nowData : NaN);
  if (nowError || Number.isNaN(serverNow.getTime())) {
    return json({ ok: false, errorCode: 'CLOCK_UNAVAILABLE', message: 'No server clock.' }, 500);
  }

  // 4. Verificación determinista ------------------------------------------------
  const result = verifyDailyRunServer(
    replay as Parameters<typeof verifyDailyRunServer>[0],
    serverNow
  );
  if (!result.ok || !result.verification) {
    return json({
      ok: false,
      errorCode: result.errorCode,
      message: result.message,
      dateKey: result.dateKey,
    });
  }

  // 5. Perfil de confianza (nombre y país NO vienen del cliente) -----------------
  const { data: profile } = await admin
    .from('profiles')
    .select('manager_name, country')
    .eq('id', userId)
    .maybeSingle();

  const summary = result.verification.resumenVerificado;
  const { data: rpcData, error: rpcError } = await admin.rpc('submit_daily_run_verified', {
    p_user_id: userId,
    p_manager_name: profile?.manager_name ?? 'Míster_Invitado',
    p_country: profile?.country ?? 'ES',
    p_division_reached: Math.max(1, Math.round(summary.divisionesSuperadas) + 1),
    p_matches_won: Math.max(0, Math.round(summary.partidosGanados)),
    p_total_score: summary.peligroAcumulado,
    p_verified_hash: result.verification.hashCriptografico,
    p_daily_date: result.dateKey, // mismo dateKey validado (sin recalcular now())
    p_rules_version: result.verification.versionReglas,
    p_catalog_version: result.catalogVersion,
    p_mutator_id: result.modifierId,
  });
  if (rpcError || !rpcData) {
    return json(
      { ok: false, errorCode: 'PERSISTENCE_FAILED', message: rpcError?.message ?? 'RPC failed.' },
      500
    );
  }

  const payload = rpcData as { inserted: boolean; row: Record<string, unknown> };
  return json({
    ok: true,
    status: payload.inserted ? 'DAILY_ACCEPTED' : 'DAILY_ALREADY_PLAYED',
    row: payload.row,
  });
});
