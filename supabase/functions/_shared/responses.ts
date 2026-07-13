import { createCorsResponse, withCorsHeaders } from './cors.ts';

export function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCorsHeaders({
      'Content-Type': 'application/json; charset=utf-8',
    }),
  });
}

export function errorResponse(
  message: string,
  status = 400,
  extra: Record<string, unknown> = {},
) {
  return jsonResponse(
    {
      ok: false,
      error: message,
      ...extra,
    },
    status,
  );
}

export function okResponse<T>(body: T) {
  return jsonResponse(
    {
      ok: true,
      data: body,
    },
    200,
  );
}

export { createCorsResponse };
