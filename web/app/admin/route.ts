import { api } from '../data';

// Preserve the editor's document, script policy and same-origin session boundary.
export async function GET() {
  const upstream = await fetch(api + '/admin.html', { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!upstream.ok) return new Response('Editor unavailable', { status: 503 });
  return new Response(upstream.body, { headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'Content-Security-Policy': upstream.headers.get('content-security-policy') || "default-src 'self'",
  } });
}
