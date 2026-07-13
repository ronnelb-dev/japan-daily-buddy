export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-request-id',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

export function createCorsResponse() {
  return new Response('ok', {
    status: 204,
    headers: corsHeaders,
  });
}

export function withCorsHeaders(headers: HeadersInit = {}) {
  return {
    ...corsHeaders,
    ...headers,
  };
}
