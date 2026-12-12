export const resources = [
  'profile',
  'projects',
  'resume',
  'skills',
  'interests',
  'contact',
  'site',
  'settings',
  'subscriptions',
] as const;
export type Resource = (typeof resources)[number];
export type Panel =
  | Resource
  | 'overview'
  | 'media'
  | 'recovery'
  | 'security'
  | 'insights'
  | 'appearance'
  | 'testimonials';
export type RecordData = Record<string, unknown>;
export type Content = RecordData | RecordData[];
export type Version = {
  version: string;
  savedAt: string;
  value: Content;
  original: Content;
  draft?: { data: Content; version: string };
};
export type LibraryItem = { path: string; group: string; name: string; usedBy: string[]; bytes: number };
export type Revision = { section: Resource; id: string; reason: string; createdAt: string; data?: Content };
export type Dashboard = {
  counts: Record<string, number>;
  issues: { section: Panel; message: string }[];
  upcoming: { name: string; daysLeft: number; renewalDate: string }[];
  subscriptions: { active: number; due30: number };
  email: { configured: boolean; verified: boolean; checkedAt?: string };
  automation: { configured: boolean; lastRun?: string; status?: string };
  latestRevision?: Revision;
  activity: { at: string; action: string; detail: string }[];
  links: { results: { url: string; label: string; status: number | null }[]; checkedAt?: string };
};

export function resource(panel: Panel): Resource | undefined {
  if (panel === 'insights' || panel === 'appearance' || panel === 'testimonials') return 'site';
  return resources.find((s) => s === panel);
}
export const endpoint = (key: Resource) =>
  ['site', 'settings', 'subscriptions'].includes(key) ? key : 'portfolio/' + key;
const draftKey = (key: Resource) => 'portfolio-draft-v1:' + key;
export function draft(key: Resource, record?: Version | null) {
  if (key === 'settings' || key === 'subscriptions') return;
  try {
    if (record === null) sessionStorage.removeItem(draftKey(key));
    else if (record)
      sessionStorage.setItem(draftKey(key), JSON.stringify({ version: record.version, data: record.value }));
    else {
      const saved = JSON.parse(sessionStorage.getItem(draftKey(key)) || 'null');
      if (saved && saved.data && typeof saved.version === 'string') return saved as Version['draft'];
    }
  } catch {
    /* Memory editing stays available when browser storage is disabled. */
  }
}
export function dirty(row?: Version) {
  return !!row && JSON.stringify(row.original) !== JSON.stringify(row.value);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number
  ) {
    super(message);
  }
}

export function createClient(onExpired: () => void) {
  let csrf = '';
  return async function request<T = RecordData>(
    path: string,
    method = 'GET',
    body?: unknown,
    version?: string
  ) {
    const headers = new Headers();
    if (method !== 'GET') headers.set('X-CSRF-Token', csrf);
    if (version) headers.set('If-Match', version);
    if (body !== undefined)
      headers.set('Content-Type', body instanceof File ? body.type : 'application/json');
    const response = await fetch('/api/admin/' + path, {
      method,
      headers,
      cache: 'no-store',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(60000),
      body: body instanceof File ? body : JSON.stringify(body),
    });
    if ([401, 403].includes(response.status) && path !== 'login') onExpired();
    if (!response.headers.get('content-type')?.includes('application/json')) {
      throw new ApiError(
        '/api/admin/' + path + ' returned an unexpected response (HTTP ' + response.status + ').',
        response.status
      );
    }
    const result = await response.json().catch(() => null);
    if (!result) throw new ApiError('Invalid JSON from /api/admin/' + path, response.status);
    if (!response.ok) {
      const fields = result.fields
        ?.slice(0, 5)
        .map((f: { path: string; message: string }) => f.path + ': ' + f.message)
        .join(' ');
      throw new ApiError(fields || result.error || 'Request failed.', response.status);
    }
    if (result.csrfToken) csrf = result.csrfToken;
    return {
      data: result as T,
      version: response.headers.get('X-Data-Version') || '',
      savedAt: response.headers.get('X-Saved-At') || '',
    };
  };
}
export type Request = ReturnType<typeof createClient>;
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Unable to complete the request.');
export const date = (value?: string) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not yet';
export const object = (value: unknown): RecordData =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as RecordData) : {};
export const rows = (value: unknown): RecordData[] => (Array.isArray(value) ? value : []);
export const str = (value: unknown) => String(value ?? '');
export const label = (value: string) =>
  value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
