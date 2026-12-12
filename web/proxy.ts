import { NextRequest, NextResponse } from 'next/server';

export function proxy(request:NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const policy = [
    "default-src 'self'", "frame-ancestors 'self'", "object-src 'none'", "base-uri 'self'",
    "script-src 'self' 'nonce-" + nonce + "' https://www.googletagmanager.com" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
    "style-src 'self' 'unsafe-inline'", "img-src 'self' https: data: blob:",
    "font-src 'self' data:", "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com"
  ].join('; ');
  const headers = new Headers(request.headers);
  headers.set('Content-Security-Policy', policy);
  headers.set('x-nonce',nonce);
  const response = NextResponse.next({request:{headers}});
  response.headers.set('Content-Security-Policy',policy);
  return response;
}
export const config = { matcher: ['/', '/projects/:path*','/insights/:path*','/resume','/admin'] };
