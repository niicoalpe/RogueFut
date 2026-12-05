export const MAX_BODY_BYTES = 2_000_000;

export const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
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
