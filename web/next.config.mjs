import path from 'node:path';
const api = process.env.PORTFOLIO_API || 'http://127.0.0.1:3003';

export default {
  outputFileTracingRoot: path.resolve('..'),
  poweredByHeader: false,
  experimental: { cpus: 2 },
  serverExternalPackages: ['@pdf-lib/fontkit', 'pdf-lib'],
  async redirects() {
    return [
      { source: '/admin.html', destination: '/admin', permanent: true },
      { source: '/index.html', destination: '/', permanent: true }
    ];
  },
  async rewrites() {
    // In production Nginx owns these paths. Keep the same origin in development.
    if (process.env.NODE_ENV === 'production') return [];
    return ['/api/:path*', '/assets/:path*', '/send-email'].map(source => ({source, destination: api + source}));
  },
  async headers() {
    return [{source:'/admin',headers:[
      {key:'X-Robots-Tag',value:'noindex, nofollow'},
      {key:'Cache-Control',value:'private, no-store'}
    ]},{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
    ] }];
  }
};
