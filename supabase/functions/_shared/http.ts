export const MAX_BODY_BYTES = 2_000_000;

const DEFAULT_ALLOWED_ORIGINS = [
  'https://roguefut.pages.dev',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const PAGES_PREVIEW_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.roguefut\.pages\.dev$/i;

function resolveAllowedOrigins(): string[] {
  const configured = Deno.env.get('ALLOWED_ORIGINS')?.trim();
  if (!configured) {
    return DEFAULT_ALLOWED_ORIGINS;
  }
  const parsed = configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : DEFAULT_ALLOWED_ORIGINS;
}

function isOriginAllowed(origin: string, allowedOrigins: readonly string[]): boolean {
  if (allowedOrigins.includes(origin)) return true;
  if (PAGES_PREVIEW_ORIGIN_REGEX.test(origin)) return true;
  return false;
}

export function getCorsHeaders(req?: Request): Record<string, string> {
  const allowedOrigins = resolveAllowedOrigins();
  const baseHeaders: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-supabase-api-version, x-region, traceparent, tracestate, baggage',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  if (allowedOrigins.includes('*')) {
    return {
      ...baseHeaders,
      'Access-Control-Allow-Origin': '*',
    };
  }

  const requestOrigin = req?.headers.get('origin')?.trim();
  const allowedOrigin =
    requestOrigin && isOriginAllowed(requestOrigin, allowedOrigins)
      ? requestOrigin
      : allowedOrigins[0];

  return {
    ...baseHeaders,
    'Access-Control-Allow-Origin': allowedOrigin,
    Vary: 'Origin',
  };
}

export function json(body: unknown, status = 200, req?: Request): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(req), 'Content-Type': 'application/json' },
  });
}

export type ReadJsonBodyResult =
  | { ok: true; data: unknown }
  | {
      ok: false;
      status: 400 | 413;
      errorCode: 'BAD_REQUEST' | 'PAYLOAD_TOO_LARGE';
      message: string;
    };

/**
 * Lee el cuerpo HTTP en streaming aplicando un límite REAL de bytes
 * (no depende únicamente de la cabecera Content-Length, que puede omitirse o falsificarse).
 */
export async function readJsonBodyWithLimit(
  req: Request,
  maxBytes: number = MAX_BODY_BYTES
): Promise<ReadJsonBodyResult> {
  const declaredLength = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return {
      ok: false,
      status: 413,
      errorCode: 'PAYLOAD_TOO_LARGE',
      message: 'Body too large.',
    };
  }

  if (!req.body) {
    return {
      ok: false,
      status: 400,
      errorCode: 'BAD_REQUEST',
      message: 'Empty body.',
    };
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          try {
            await reader.cancel();
          } catch {
            // Ignorar errores al cancelar el stream
          }
          return {
            ok: false,
            status: 413,
            errorCode: 'PAYLOAD_TOO_LARGE',
            message: 'Body too large.',
          };
        }
        chunks.push(value);
      }
    }
  } catch {
    return {
      ok: false,
      status: 400,
      errorCode: 'BAD_REQUEST',
      message: 'Failed to read body.',
    };
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder().decode(merged);
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return {
      ok: false,
      status: 400,
      errorCode: 'BAD_REQUEST',
      message: 'Invalid JSON.',
    };
  }
}
