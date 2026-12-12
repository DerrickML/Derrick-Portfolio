import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileText,
  FolderOpen,
  History,
  Link2,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  date,
  label,
  message,
  resources,
  type Dashboard,
  type LibraryItem,
  type Panel,
  type Request,
  type Resource,
  type Revision,
} from './api';
import { Modal, SearchBox } from './controls';
import { image } from '../types';

type Tools = { request: Request; run: (work: () => Promise<string>) => void };
export function Activity({ dashboard, all = false }: { dashboard: Dashboard; all?: boolean }) {
  return (
    <section className="block">
      <h3>Recent activity</h3>
      {dashboard.activity.slice(0, all ? 30 : 5).map((a, i) => (
        <div key={i} className="line item">
          <span>
            {a.action}
            <small>{a.detail}</small>
          </span>
          <time>{date(a.at)}</time>
        </div>
      ))}
      {!dashboard.activity.length && <p className="quiet">No activity recorded.</p>}
    </section>
  );
}
export function Overview({
  dashboard: d,
  go,
  request,
  run,
}: Tools & { dashboard: Dashboard; go: (p: Panel) => void }) {
  const stats = [
    { key: 'projects', title: 'Projects', icon: FolderOpen, count: d.counts.projects },
    { key: 'resume', title: 'Resume entries', icon: FileText, count: d.counts.resume },
    { key: 'subscriptions', title: 'Renewals in 30 days', icon: CalendarClock, count: d.subscriptions.due30 },
    {
      key: d.issues[0]?.section || 'settings',
      title: 'Needs attention',
      icon: AlertCircle,
      count: d.issues.length,
    },
  ] as const;
  return (
    <>
      <div className="metrics">
        {stats.map((s) => (
          <button key={s.title} onClick={() => go(s.key)}>
            <s.icon />
            <span>{s.title}</span>
            <strong>{s.count || 0}</strong>
            <ChevronRight />
          </button>
        ))}
      </div>
      <div className="overview-grid">
        <div>
          <section className="block">
            <div className="line">
              <h3>Needs attention</h3>
              <button
                onClick={() =>
                  run(async () => {
                    const { data } = await request<{ results: unknown[] }>('links/check', 'POST');
                    return data.results.length + ' saved links checked.';
                  })
                }
              >
                <Link2 />
                Check saved links
              </button>
            </div>
            {d.issues.map((item, i) => (
              <button className="issue" key={i} onClick={() => go(item.section)}>
                <AlertCircle />
                {item.message}
                <ArrowUpRight />
              </button>
            ))}
            {!d.issues.length && (
              <p className="quiet">
                <CheckCircle2 /> No issues found.
              </p>
            )}
            {d.links.checkedAt && (
              <details>
                <summary>Link report / {date(d.links.checkedAt)}</summary>
                {d.links.results.map((r, i) => (
                  <div key={i} className="line item">
                    {r.label}
                    <small>{r.status || 'Unverified'}</small>
                  </div>
                ))}
              </details>
            )}
          </section>
          <Activity dashboard={d} />
        </div>
        <div>
          <section className="block">
            <div className="line">
              <h3>Upcoming renewals</h3>
              <button title="Manage subscriptions" onClick={() => go('subscriptions')}>
                <ArrowUpRight />
              </button>
            </div>
            {d.upcoming.map((item, i) => (
              <div key={i} className="line item">
                <span>
                  {item.name}
                  <small>{item.renewalDate}</small>
                </span>
                <span className={item.daysLeft < 0 ? 'danger' : ''}>
                  {item.daysLeft < 0 ? -item.daysLeft + ' days overdue' : item.daysLeft + ' days left'}
                </span>
              </div>
            ))}
            {!d.upcoming.length && <p className="quiet">No active subscriptions.</p>}
          </section>
          <section className="block">
            <h3>System status</h3>
            <div className="line item">
              Email
              <small>
                {d.email.verified ? 'Verified' : d.email.configured ? 'Unverified' : 'Not configured'}
              </small>
            </div>
            <div className="line item">
              Scheduler token<small>{d.automation.configured ? 'Configured' : 'Missing'}</small>
            </div>
            <div className="line item">
              Reminder check
              <small>
                {date(d.automation.lastRun)} {d.automation.status}
              </small>
            </div>
            <div className="line item">
              Recovery point<small>{date(d.latestRevision?.createdAt)}</small>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export function Library({ request, run, pick }: Tools & { pick?: (path: string) => void }) {
  const [files, list] = useState<LibraryItem[]>();
  const [query, search] = useState('');
  const [unused, filter] = useState(false);
  const [error, fail] = useState('');
  async function load() {
    fail('');
    try {
      list((await request<{ files: LibraryItem[] }>('media')).data.files);
    } catch (e) {
      fail(message(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  const visible = files?.filter(
    (f) => (!unused || !f.usedBy.length) && f.path.toLowerCase().includes(query.toLowerCase())
  );
  return (
    <section className="library">
      <div className="line">
        <SearchBox value={query} set={search} placeholder="Search media" />
        <label className="check">
          <input type="checkbox" checked={unused} onChange={(e) => filter(e.target.checked)} />
          Unused only
        </label>
        {!pick && (
          <label className="upload">
            <Upload />
            Upload image
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f)
                  run(async () => {
                    await request('uploads/general', 'POST', f);
                    await load();
                    return 'Uploaded ' + f.name;
                  });
              }}
            />
          </label>
        )}
      </div>
      {error ? (
        <button onClick={load}>
          <RefreshCw />
          {error} Retry
        </button>
      ) : !visible ? (
        <p>Loading images...</p>
      ) : !visible.length ? (
        <p className="quiet">No images found.</p>
      ) : null}
      <div className="media-grid">
        {visible?.map((f) => (
          <div key={f.path}>
            <button
              className="media-image"
              title={pick ? 'Select image' : 'Open image'}
              onClick={() => (pick ? pick(f.path) : window.open(image(f.path), '_blank', 'noopener'))}
            >
              <img src={image(f.path)} alt={f.name} loading="lazy" />
            </button>
            <div className="line">
              <small>
                {f.group} / {Math.ceil(f.bytes / 1024)} KB
              </small>
              {!pick && (
                <div className="inline">
                  <button
                    title="Copy path"
                    onClick={() =>
                      run(async () => {
                        await navigator.clipboard.writeText(f.path);
                        return 'Path copied.';
                      })
                    }
                  >
                    <Copy />
                  </button>
                  <button
                    title="Delete unused image"
                    disabled={!!f.usedBy.length}
                    onClick={() => {
                      if (confirm('Permanently delete ' + f.name + '?'))
                        run(async () => {
                          await request('media/' + f.group + '/' + f.name, 'DELETE');
                          await load();
                          return 'Image deleted.';
                        });
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              )}
            </div>
            <small>{f.usedBy.join(', ') || 'Unused'}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

export function Recovery({ request, run, restore }: Tools & { restore: (r: Revision) => Promise<void> }) {
  const [revisions, list] = useState<Revision[]>();
  const [filter, select] = useState('');
  const [detail, show] = useState<Revision>();
  const [error, fail] = useState('');
  async function load() {
    fail('');
    try {
      list((await request<{ revisions: Revision[] }>('revisions')).data.revisions);
    } catch (e) {
      fail(message(e));
    }
  }
  useEffect(() => {
    void load();
  }, []);
  return (
    <>
      <div className="line">
        <select aria-label="Filter revisions" value={filter} onChange={(e) => select(e.target.value)}>
          <option value="">All sections</option>
          {resources.map((r) => (
            <option key={r} value={r}>
              {label(r)}
            </option>
          ))}
        </select>
        <div className="inline">
          <button
            onClick={() =>
              run(async () => {
                const { data } = await request('backups', 'POST');
                await load();
                return 'Snapshot created for ' + data.count + ' sections.';
              })
            }
          >
            <Plus />
            Create snapshot
          </button>
          <a className="button" href="/api/admin/backup/export" download>
            <Download />
            Export backup
          </a>
        </div>
      </div>
      {error ? <button onClick={load}>{error} Retry</button> : !revisions ? 'Loading revisions...' : null}
      {revisions
        ?.filter((r) => !filter || r.section === filter)
        .map((r) => (
          <button
            className="revision"
            key={r.id}
            onClick={() =>
              run(async () => {
                show((await request<Revision>('revisions/' + r.id)).data);
                return '';
              })
            }
          >
            <History />
            <span>
              {label(r.section)}
              <small>{r.reason}</small>
            </span>
            <time>{date(r.createdAt)}</time>
            <ChevronRight />
          </button>
        ))}
      {revisions && !revisions.some((r) => !filter || r.section === filter) && (
        <p className="quiet">No recovery points.</p>
      )}
      {detail && (
        <Modal title={label(detail.section) + ' / ' + date(detail.createdAt)} close={() => show(undefined)}>
          <pre>{JSON.stringify(detail.data, null, 2)}</pre>
          <div className="modal-foot">
            <button
              onClick={() => {
                if (confirm('Replace the saved ' + detail.section + ' with this revision?')) {
                  show(undefined);
                  run(async () => {
                    await restore(detail);
                    await load();
                    return 'Revision restored.';
                  });
                }
              }}
            >
              <History />
              Restore revision
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Preview({
  payload,
  hash,
  close,
}: {
  payload: Record<string, unknown>;
  hash: string;
  close: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [mobile, resize] = useState(false);
  const [ready, setReady] = useState(false);
  const [key, refresh] = useState(0);
  useEffect(() => {
    function send(e: MessageEvent) {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        e.data?.type === 'portfolio-preview-ready'
      ) {
        frame.current.contentWindow?.postMessage(
          { type: 'portfolio-preview-data', payload },
          location.origin
        );
      }
    }
    window.addEventListener('message', send);
    setReady(true);
    return () => window.removeEventListener('message', send);
  }, [payload]);
  return (
    <Modal title="Draft preview" close={close} wide>
      <div className="tabs">
        {['Desktop', 'Phone'].map((t, i) => (
          <button key={t} aria-pressed={mobile === !!i} onClick={() => resize(!!i)}>
            {t}
          </button>
        ))}
        <button title="Reload preview" onClick={() => refresh(key + 1)}>
          <RefreshCw />
        </button>
      </div>
      {ready && (
        <iframe
          title="Draft preview"
          ref={frame}
          className={mobile ? 'phone' : ''}
          src={'/?preview=1&view=' + key + '#' + hash}
        />
      )}
    </Modal>
  );
}
