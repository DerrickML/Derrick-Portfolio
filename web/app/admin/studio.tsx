'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowUpRight,
  BellRing,
  BookOpen,
  Check,
  ChevronRight,
  Contact,
  Eye,
  FileText,
  FolderOpen,
  History,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  PanelTop,
  Quote,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  UserRound,
  X,
  type LucideIcon,
} from 'lucide-react';
import {
  createClient,
  date,
  dirty,
  draft,
  endpoint,
  label,
  message,
  object,
  resource,
  resources,
  str,
  type Content,
  type Dashboard,
  type Panel,
  type Resource,
  type Version,
} from './api';
import { Modal, Secret, type MediaTools } from './controls';
import { Editor, Password } from './editors';
import { Activity, Library, Overview, Preview, Recovery } from './workspace';
import { image, type Testimonial } from '../types';

const sections: Record<Panel, [string, LucideIcon]> = {
  overview: ['Overview', LayoutDashboard],
  profile: ['Profile', UserRound],
  projects: ['Projects', FolderOpen],
  resume: ['Resume', FileText],
  skills: ['Skills', Sparkles],
  interests: ['Interests', Star],
  contact: ['Contact', Contact],
  insights: ['Insights', BookOpen],
  testimonials: ['Testimonials', Quote],
  media: ['Media library', Images],
  appearance: ['Appearance', Palette],
  site: ['Site & navigation', PanelTop],
  settings: ['Settings', Settings],
  subscriptions: ['Subscriptions', BellRing],
  recovery: ['Recovery', History],
  security: ['Security', ShieldCheck],
};
const panels = Object.keys(sections) as Panel[];
const headings: Partial<Record<Panel, string>> = {
  profile: 'Portfolio',
  appearance: 'Website',
  subscriptions: 'Private',
};
type Records = Partial<Record<Resource, Version>>;

export default function Studio() {
  const [auth, setAuth] = useState<'loading' | 'login' | 'ready'>('loading');
  const [error, fail] = useState('');
  const [password, change] = useState('');
  const [busy, lock] = useState(false);
  const [request] = useState(() =>
    createClient(() => {
      setAuth('login');
      fail('Session expired. Sign in again.');
    })
  );
  async function check() {
    fail('');
    setAuth('loading');
    try {
      setAuth((await request('check')).data.authenticated ? 'ready' : 'login');
    } catch (e) {
      fail(message(e));
      setAuth('login');
    }
  }
  useEffect(() => {
    void check();
  }, []);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const username = new FormData(e.currentTarget).get('username');
    lock(true);
    fail('');
    try {
      await request('check');
      await request('login', 'POST', { username, password });
      change('');
      setAuth('ready');
    } catch (e) {
      fail(message(e));
    } finally {
      lock(false);
    }
  }
  if (auth === 'ready')
    return (
      <Workspace
        request={request}
        exit={() => {
          setAuth('login');
          fail('');
        }}
      />
    );
  return (
    <main className="login">
      <div className="login-bar">
        <a href="/" className="brand">
          DM<span>.</span>
        </a>
        <a href="/">
          View portfolio <ArrowUpRight />
        </a>
      </div>
      <div className="login-content">
        <img className="ink" src="/art/cobalt.webp" alt="" />
        <form onSubmit={login} className="login-form">
          <h1>
            Portfolio Studio<span>.</span>
          </h1>
          <label>
            Username
            <input name="username" required autoComplete="username" autoCapitalize="none" />
          </label>
          <Secret name="Password" value={password} set={change} autoComplete="current-password" />
          {error && <p role="alert">{error}</p>}
          <button type="submit" className="primary" disabled={busy || auth === 'loading'}>
            {busy ? 'Signing in...' : auth === 'loading' ? 'Checking session...' : 'Sign in'}
            <ArrowUpRight />
          </button>
        </form>
      </div>
    </main>
  );
}

function Workspace({ request, exit }: { request: ReturnType<typeof createClient>; exit: () => void }) {
  const [panel, select] = useState<Panel>('overview');
  const [records, setRecords] = useState<Records>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dashboard, summary] = useState<Dashboard>();
  const [busy, setBusy] = useState(false);
  const [toast, notify] = useState<{ error: boolean; text: string; dialog?: HTMLDialogElement }>();
  const [picker, pick] = useState<{ set: (v: string) => void }>();
  const [preview, show] = useState<Record<string, unknown>>();
  const [drawer, open] = useState(false);
  const main = useRef<HTMLElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const key = resource(panel);
  const row = key ? records[key] : undefined;
  const changed = dirty(row);
  const pending = resources.some((k) => dirty(records[k]));
  const profile = object(records.profile?.value);
  const photo = image(
    str(object(object(records.settings?.value).images).profileImage) || str(profile.profileImage)
  );
  function go(next: Panel) {
    select(next);
    open(false);
    notify(undefined);
    if (location.hash !== '#' + next) history.pushState(null, '', '#' + next);
    window.scrollTo(0, 0);
    main.current?.focus();
  }
  async function overview() {
    try {
      summary((await request<Dashboard>('dashboard')).data);
      setErrors((prev) => ({ ...prev, overview: '' }));
    } catch (e) {
      setErrors((prev) => ({ ...prev, overview: message(e) }));
    }
  }
  async function load(k: Resource, initial = false) {
    try {
      const { data, version, savedAt } = await request<Content>(endpoint(k));
      if (!version) throw new Error('Missing version. Please reload.');
      const recovered = initial ? draft(k) : undefined;
      setRecords((prev) => ({
        ...prev,
        [k]: { value: data, original: data, version, savedAt, draft: recovered },
      }));
      setErrors((prev) => ({ ...prev, [k]: '' }));
      if (!initial) draft(k, null);
    } catch (e) {
      setErrors((prev) => ({ ...prev, [k]: message(e) }));
      if (!initial) throw e;
    }
  }
  useEffect(() => {
    function navigate() {
      const next = location.hash.substring(1) as Panel;
      select(panels.includes(next) ? next : 'overview');
      open(false);
    }
    navigate();
    window.addEventListener('popstate', navigate);
    void overview();
    for (const k of resources) void load(k, true);
    return () => window.removeEventListener('popstate', navigate);
  }, []);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (pending || busy || document.querySelector('dialog[open] input')) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [pending, busy]);
  useEffect(() => {
    if (!toast || toast.error) return;
    const timer = setTimeout(() => notify(undefined), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function run(fn: () => Promise<string>) {
    if (busy) return;
    setBusy(true);
    notify(undefined);
    try {
      const text = await fn();
      if (text) {
        notify({ error: false, text });
        void overview();
      }
    } catch (e) {
      const dialog = Array.from(document.querySelectorAll<HTMLDialogElement>('dialog[open]')).at(-1);
      notify({ error: true, text: message(e), dialog });
    } finally {
      setBusy(false);
    }
  }
  function update(value: Content) {
    if (!key || !row) return;
    const next = { ...row, value, draft: undefined };
    setRecords((prev) => ({ ...prev, [key]: next }));
    draft(key, dirty(next) ? next : null);
  }
  function save() {
    if (!row || !key || !changed) return;
    if (key === 'settings' && !confirm('Save images, analytics and email settings together?')) return;
    if (
      key === 'site' &&
      !confirm(
        'Publish Appearance, Site & navigation, Testimonials and Insights together? Unchecked articles stay private.'
      )
    )
      return;
    void run(async () => {
      const value = object(row.value);
      const payload =
        key === 'subscriptions'
          ? { settings: value.settings, subscriptions: value.subscriptions }
          : row.value;
      const result = await request<{ data: Content; site: Content; settings: Content }>(
        endpoint(key),
        'PUT',
        payload,
        row.version
      );
      const content = result.data.data || result.data.site || result.data.settings;
      if (!result.version || !content) throw new Error('Save response incomplete. Reload this section.');
      setRecords((prev) => ({
        ...prev,
        [key]: { value: content, original: content, version: result.version, savedAt: result.savedAt },
      }));
      draft(key, null);
      return 'Saved ' + label(key) + '.';
    });
  }
  function signOut() {
    if (
      (pending || resources.some((k) => records[k]?.draft)) &&
      !confirm('Sign out and clear drafts in this tab?')
    )
      return;
    void run(async () => {
      await request('logout', 'POST');
      resources.forEach((k) => draft(k, null));
      exit();
      return '';
    });
  }
  const media: MediaTools = {
    choose: (set) => pick({ set }),
    upload: (file, group, set) =>
      void run(async () => {
        if (file.size > 8 * 1024 * 1024) throw new Error('Images must be under 8 MB.');
        const result = await request('uploads/' + group, 'POST', file);
        set(str(result.data.path));
        return 'Image uploaded.';
      }),
  };
  function previewDraft() {
    const { profile, skills, interests, contact, resume, projects, site, settings } = records;
    const payload = {
      profile: profile?.value,
      skills: skills?.value,
      interests: interests?.value,
      contact: contact?.value,
      resume: resume?.value,
      projects: projects?.value,
      site: site?.value,
      settings: { images: object(settings?.value).images, analytics: {} },
    };
    const draftSite = object(site?.value);
    const config = object(draftSite.testimonials);
    const enabled = object(object(draftSite.sections).testimonials).enabled;
    const newFeed = config.sourceUrl !== object(object(site?.original).testimonials).sourceUrl;
    if (!enabled || (!newFeed && panel !== 'testimonials')) return show(payload);
    void run(async () => {
      if (!config.sourceUrl) throw new Error('Enter a testimonial feed URL to preview.');
      const { data } = await request<Testimonial[]>('testimonials/preview', 'POST', config);
      if (!data.length) throw new Error('No testimonials were found in this feed.');
      show({ ...payload, testimonialPreview: data });
      return '';
    });
  }
  const tools = { request, run };
  const previewReady = resources.every((k) => k === 'subscriptions' || (records[k] && !errors[k]));
  const hash =
    (
      {
        profile: 'header',
        contact: 'contact',
        skills: 'skills',
        interests: 'interests',
        projects: 'projects',
        resume: 'resume',
        insights: 'insights',
        testimonials: 'testimonials',
      } as Partial<Record<Panel, string>>
    )[panel] || 'header';
  const notice = toast && (
    <div className={'notice ' + (toast.error ? 'bad' : '')} role={toast.error ? 'alert' : 'status'}>
      {toast.text}
      <button title="Dismiss" onClick={() => notify(undefined)}>
        <X />
      </button>
    </div>
  );
  const sidebar = (
    <>
      <div className="side-brand">
        <a className="brand" href="/">
          DM<span>.</span>
        </a>
        <strong>Studio</strong>
        <button className="mobile-toggle" title="Close menu" onClick={() => open(false)}>
          <X />
        </button>
      </div>
      <div role="navigation" aria-label="Workspace" className="side-links">
        {panels.map((p) => {
          const Icon = sections[p][1];
          const k = resource(p);
          return (
            <div key={p}>
              {headings[p] && <small>{headings[p]}</small>}
              <button onClick={() => go(p)} aria-current={panel === p ? 'page' : undefined} data-section={p}>
                <Icon />
                {sections[p][0]}
                {k && dirty(records[k]) && <span className="dot" aria-label="Unsaved changes" />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="user">
        {photo && <img src={photo} alt="" />}
        <div>
          <strong>{str(profile.name) || 'Administrator'}</strong>
          <small>Administrator</small>
        </div>
        <button title="Sign out" aria-label="Sign out" onClick={signOut}>
          <LogOut />
        </button>
      </div>
    </>
  );
  return (
    <div className="desk">
      <aside>{sidebar}</aside>
      {drawer && (
        <Modal
          title="Menu"
          close={() => {
            open(false);
            menu.current?.focus();
          }}
        >
          <div className="drawer">{sidebar}</div>
        </Modal>
      )}
      <main ref={main} tabIndex={-1} className="workarea">
        <div className="top">
          <button ref={menu} className="mobile-toggle" title="Open menu" onClick={() => open(true)}>
            <Menu />
          </button>
          <div className="crumb">
            Studio <ChevronRight /> <strong>{sections[panel][0]}</strong>
          </div>
          <div className="inline">
            <button
              id="preview-btn"
              disabled={!previewReady || busy}
              onClick={previewDraft}
              title="Preview drafts"
            >
              <Eye />
              Preview
            </button>
            <a className="button" href="/" target="_blank" rel="noopener">
              View site
              <ArrowUpRight />
            </a>
          </div>
        </div>
        <div className="body">
          <div className="line page-title">
            <div>
              <h1>
                {sections[panel][0]}
                <span>.</span>
              </h1>
              {panel === 'overview' && (
                <p>
                  {new Date().toLocaleDateString('en-GB', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              )}
            </div>
            {panel === 'overview' && (
              <button title="Refresh dashboard" onClick={overview}>
                <RefreshCw />
                Refresh
              </button>
            )}
          </div>
          {Object.entries(errors)
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} role="alert" className="line warning">
                {label(k)}: {v}
                <button
                  disabled={busy}
                  onClick={() =>
                    k === 'overview'
                      ? overview()
                      : run(async () => {
                          if (dirty(records[k as Resource]) && !confirm('Discard changes and reload?'))
                            return '';
                          await load(k as Resource, !records[k as Resource]);
                          return '';
                        })
                  }
                >
                  Retry
                </button>
              </div>
            ))}
          {row && key && (
            <div className="savebar">
              <span id="save-status">
                {changed ? 'Unsaved changes' : row.savedAt ? 'Saved ' + date(row.savedAt) : 'Saved'}
              </span>
              <div className="inline">
                <button
                  disabled={busy}
                  title="Reload latest version"
                  onClick={() => {
                    if (!(changed || row.draft) || confirm('Reload and discard local changes?'))
                      run(async () => {
                        await load(key);
                        return '';
                      });
                  }}
                >
                  <RefreshCw />
                </button>
                <button
                  disabled={busy || !changed}
                  onClick={() => {
                    if (confirm('Discard changes to ' + key + '?')) update(row.original);
                  }}
                >
                  Discard
                </button>
                <button
                  className="primary"
                  id="save-current"
                  disabled={busy || !changed || !!errors[key]}
                  onClick={save}
                >
                  <Check />
                  {busy
                    ? 'Working...'
                    : ['subscriptions', 'settings'].includes(key)
                      ? 'Save changes'
                      : 'Publish changes'}
                </button>
              </div>
            </div>
          )}
          {row?.draft && (
            <div className="line warning">
              A draft from this tab is available.
              <button
                onClick={() => {
                  if (
                    row.draft &&
                    (row.version === row.draft.version ||
                      confirm('The saved version changed. Replace the working copy with the old draft?'))
                  )
                    update(row.draft.data);
                }}
              >
                Resume draft
              </button>
              <button onClick={() => update(row.original)}>Discard draft</button>
            </div>
          )}
          {panel === 'overview' &&
            (dashboard ? (
              <Overview {...tools} dashboard={dashboard} go={go} />
            ) : (
              !errors.overview && 'Loading overview...'
            ))}
          <fieldset disabled={busy || !!row?.draft}>
            {panel === 'security' && (
              <>
                <Password {...tools} />
                {dashboard && <Activity dashboard={dashboard} all />}
              </>
            )}
            {panel === 'media' && <Library {...tools} />}
            {panel === 'recovery' && (
              <Recovery
                {...tools}
                restore={async (r) => {
                  const target = records[r.section];
                  if (!target || dirty(target) || target.draft)
                    throw new Error('Load this section and resolve any drafts before restoring.');
                  await request('revisions/' + r.id + '/restore', 'POST', {}, target.version);
                  await load(r.section);
                }}
              />
            )}
            {key &&
              (row ? (
                <Editor
                  key={panel}
                  panel={panel}
                  value={row.value}
                  media={media}
                  update={update}
                  changed={changed}
                  {...tools}
                  reload={() => load(key)}
                />
              ) : (
                !errors[key] && 'Loading section...'
              ))}
          </fieldset>
        </div>
      </main>
      {picker && (
        <Modal title="Choose image" close={() => pick(undefined)}>
          <Library
            {...tools}
            pick={(path) => {
              picker.set(path);
              pick(undefined);
            }}
          />
        </Modal>
      )}
      {preview && <Preview payload={preview} close={() => show(undefined)} hash={hash} />}
      {toast?.dialog ? createPortal(notice, toast.dialog) : notice}
    </div>
  );
}
