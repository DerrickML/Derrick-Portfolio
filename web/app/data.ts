import { cache } from 'react';
import type { Portfolio } from './types';

export const api = process.env.PORTFOLIO_API || 'http://127.0.0.1:3003';
export const origin = new URL(process.env.PUBLIC_ORIGIN || 'https://derrickml.com').origin;
export const read = cache(async (): Promise<Portfolio> => {
  const res = await fetch(api + '/api/public/portfolio', {cache:'no-store',signal:AbortSignal.timeout(6000)});
  if (!res.ok) throw new Error('Portfolio temporarily unavailable');
  return res.json();
});
