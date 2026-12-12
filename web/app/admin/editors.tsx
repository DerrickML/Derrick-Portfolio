import { useState } from 'react';
import { MailCheck, Play, Send, TestTube, ShieldCheck } from 'lucide-react';
import { groups } from '../types';
import {
  date,
  label,
  object,
  rows,
  str,
  type Panel,
  type Content,
  type RecordData,
  type Request,
} from './api';
import { Child, Fields, List, Nested, type MediaTools } from './controls';

type EditorProps = {
  panel: Panel;
  value: Content;
  update: (value: Content) => void;
  media: MediaTools;
  changed: boolean;
  request: Request;
  run: (fn: () => Promise<string>) => void;
  reload: () => Promise<void>;
};
const identity = () => ({ id: crypto.randomUUID() });
const reminder = (time: string, offsetDays = 7) => ({ ...identity(), offsetDays, time, enabled: true });

export function Editor({ panel, value, update, media, changed, request, run, reload }: EditorProps) {
  const [tab, select] = useState('');
  const [filter, setFilter] = useState('');
  const [due, setDue] = useState<RecordData[]>();
  const data = object(value);
  const props = { data, set: update, media };
  const collection = { items: rows(value), set: update, media };
  function tabs(options: Record<string, string>) {
    const key = tab || Object.keys(options)[0];
    return (
      <div className="tabs">
        {Object.entries(options).map(([k, name]) => (
          <button key={k} aria-pressed={key === k} onClick={() => select(k)}>
            {name}
          </button>
        ))}
      </div>
    );
  }
  const social = (
    <Nested
      {...props}
      title="Social profiles"
      name="socialLinks"
      singular="link"
      fields={['platform', ['url', 'Profile URL', 'url']]}
    />
  );
  if (panel === 'profile')
    return (
      <>
        {tabs({
          bio: 'Biography',
          details: 'Personal details',
          social: 'Social profiles',
          meta: 'Search & sharing',
        })}
        {!tab || tab === 'bio' ? (
          <Fields
            {...props}
            fields={[
              'name',
              'fullName',
              ['tagline', 'Headline', 'long'],
              'aboutTitle',
              ['aboutText', 'Biography', 'body'],
            ]}
          />
        ) : tab === 'details' ? (
          <Nested
            {...props}
            title="Personal details"
            name="details"
            singular="detail"
            fields={['label', 'value']}
          />
        ) : tab === 'social' ? (
          social
        ) : (
          <Child
            {...props}
            name="meta"
            fields={['title', 'keywords', ['description', 'Search description', 'long']]}
          />
        )}
      </>
    );
  if (panel === 'contact')
    return (
      <>
        <Fields {...props} fields={[['address', 'Location', 'long']]} />
        <Nested
          {...props}
          title="Emails"
          name="emails"
          singular="email"
          fields={[['address', 'Email address', 'email']]}
        />
        <Nested
          {...props}
          title="Phones"
          name="phones"
          singular="phone"
          fields={['number', ['tel', 'Dial number', 'tel']]}
        />
        {social}
      </>
    );
  if (panel === 'skills')
    return (
      <List
        {...collection}
        title="Skills"
        singular="skill"
        searchable
        empty={() => ({ percentage: 80 })}
        fields={['name', 'group', ['percentage', 'Proficiency', 'range']]}
      />
    );
  if (panel === 'interests')
    return (
      <List
        {...collection}
        title="Interests"
        singular="interest"
        empty={() => ({ color: '#214cf1' })}
        fields={['name', ['color', 'Accent', 'color']]}
      />
    );
  if (panel === 'projects')
    return (
      <List
        {...collection}
        title="Project library"
        singular="project"
        searchable
        empty={() => ({ ...identity(), status: 'Ongoing', gallery: [] })}
        fields={[
          'title',
          'category',
          ['status', 'Status', 'select', ['Ongoing', 'Completed']],
          'client',
          ['startDate', 'Start', 'month'],
          ['endDate', 'End', 'month'],
          ['image', 'Cover image', 'image:project'],
          ['description', 'Summary', 'long'],
          ['challenge', 'Challenge', 'long'],
          ['fullDescription', 'What I built', 'body'],
          ['outcome', 'Outcome', 'long'],
          ['technologies', 'Technologies (one per line)', 'lines'],
          ['highlights', 'Highlights (one per line)', 'lines'],
          ['liveUrl', 'Live URL', 'url'],
          ['repoUrl', 'Source URL', 'url'],
        ]}
        extra={(p) => (
          <List
            title="Gallery"
            singular="image"
            media={media}
            limit={20}
            fields={[['path', 'Image', 'image:project']]}
            items={((p.data.gallery as string[]) || []).map((path) => ({ path }))}
            set={(items) => p.set({ ...p.data, gallery: items.map((x) => str(x.path)).filter(Boolean) })}
          />
        )}
      />
    );
  if (panel === 'resume')
    return (
      <>
        {tabs({ summary: 'Summary', ...groups })}
        {!tab || tab === 'summary' ? (
          <>
            <Child {...props} name="summary" fields={['name', ['text', 'Professional summary', 'long']]} />
            <h3>Areas of interest</h3>
            <Child
              {...props}
              name="areasOfInterest"
              fields={['title', ['description', 'Description', 'long']]}
            />
          </>
        ) : (
          <Nested
            key={tab}
            {...props}
            title={groups[tab as keyof typeof groups]}
            name={tab}
            singular="entry"
            searchable
            fields={
              tab === 'experience'
                ? ['title', 'organization', 'period', ['bullets', 'Responsibilities (one per line)', 'lines']]
                : tab === 'research'
                  ? [
                      'title',
                      'institution',
                      'period',
                      ['bullets', 'Findings (one per line)', 'lines'],
                      'publicationTitle',
                      ['publicationUrl', 'Publication URL', 'url'],
                    ]
                  : ['title', 'institution', 'period', ['description', 'Description', 'long']]
            }
          />
        )}
      </>
    );
  if (panel === 'insights')
    return (
      <Nested
        {...props}
        title="Articles"
        name="insights"
        singular="article"
        limit={100}
        searchable
        empty={() => ({ date: new Date().toISOString().slice(0, 10), published: false })}
        fields={[
          'title',
          ['slug', 'URL slug'],
          ['date', 'Date', 'date'],
          ['published', 'Publish on site', 'check'],
          ['image', 'Cover', 'image'],
          ['summary', 'Summary', 'long'],
          ['body', 'Article text', 'body'],
        ]}
      />
    );
  if (panel === 'appearance')
    return (
      <Child
        {...props}
        name="design"
        fields={[
          'displayName',
          'signature',
          'location',
          'timezone',
          ['theme', 'Default theme', 'select', ['system', 'light', 'dark']],
          ['accent', 'Accent', 'select', ['cobalt', 'teal', 'crimson', 'violet']],
          ['github', 'GitHub profile', 'url'],
          ['shareImage', 'Social sharing image', 'image'],
        ]}
      />
    );
  if (panel === 'testimonials') {
    const sections = object(data.sections);
    const config = object(data.testimonials);
    return (
      <>
        <h3>Feed</h3>
        <Fields
          media={media}
          data={object(sections.testimonials)}
          set={(next) => update({ ...data, sections: { ...sections, testimonials: next } })}
          fields={['title', ['enabled', 'Show on portfolio', 'check']]}
        />
        <div className="fields">
          <label className="full">
            Google Sheets / JSON URL
            <input
              type="url"
              data-field="sourceUrl"
              value={str(config.sourceUrl)}
              onChange={(e) => update({ ...data, testimonials: { ...config, sourceUrl: e.target.value } })}
            />
          </label>
        </div>
        <h3>Motion</h3>
        <Child
          {...props}
          name="testimonials"
          fields={[
            ['autoplay', 'Continuous autoplay', 'check'],
            ['pauseOnHover', 'Pause on hover', 'check'],
          ]}
        />
        <div className="fields">
          <label>
            Direction
            <select
              data-field="direction"
              value={str(config.direction)}
              onChange={(e) => update({ ...data, testimonials: { ...config, direction: e.target.value } })}
            >
              <option value="left">Right to left</option>
              <option value="right">Left to right</option>
            </select>
          </label>
          <label>
            Speed: {str(config.speed)} px/s
            <input
              type="range"
              aria-label="Speed"
              min="10"
              max="80"
              step="1"
              value={Number(config.speed)}
              onChange={(e) =>
                update({ ...data, testimonials: { ...config, speed: e.target.valueAsNumber } })
              }
            />
          </label>
        </div>
        <h3>Appearance</h3>
        <Child
          {...props}
          name="testimonials"
          fields={[
            ['layout', 'Layout', 'select', ['compact', 'comfortable', 'spotlight']],
            ['style', 'Style', 'select', ['cards', 'minimal', 'accent']],
            ['avatar', 'Author avatar', 'select', ['initials', 'image', 'none']],
            ['showTitle', 'Show professional title', 'check'],
          ]}
        />
        {config.avatar === 'image' && (
          <Child {...props} name="testimonials" fields={[['placeholderImage', 'Fallback image', 'image']]} />
        )}
      </>
    );
  }
  if (panel === 'site') {
    const sections = object(data.sections);
    return (
      <>
        {tabs({
          sections: 'Sections',
          navigation: 'Navigation',
          projects: 'Project labels',
          contactForm: 'Contact labels',
        })}
        {!tab || tab === 'sections' ? (
          Object.entries(sections).map(([k, v]) => (
            <div className="group-row" key={k}>
              <Fields
                media={media}
                data={object(v)}
                set={(row) => update({ ...data, sections: { ...sections, [k]: row } })}
                fields={[
                  ['enabled', label(k), 'check'],
                  ['title', 'Section title'],
                ]}
              />
            </div>
          ))
        ) : tab === 'navigation' ? (
          rows(data.navigation).map((row, i) => (
            <div className="group-row" key={i}>
              <Fields
                media={media}
                data={row}
                set={(next) =>
                  update({ ...data, navigation: rows(data.navigation).map((v, j) => (i === j ? next : v)) })
                }
                fields={[['enabled', label(str(row.id)), 'check'], 'label']}
              />
            </div>
          ))
        ) : (
          <Child
            {...props}
            name={tab}
            fields={Object.keys(object(data[tab])).filter(
              (k) =>
                !['captchaQuestion', 'captchaIntro', 'captchaCloseLabel', 'captchaIncorrectMessage'].includes(
                  k
                )
            )}
          />
        )}
      </>
    );
  }
  if (panel === 'settings')
    return (
      <>
        {tabs({ images: 'Site images', email: 'Email delivery', analytics: 'Analytics' })}
        {tab === 'email' ? (
          <>
            <Child
              {...props}
              name="email"
              fields={[
                ['host', 'SMTP host'],
                ['port', 'Port', 'number'],
                ['secure', 'Use implicit TLS', 'check'],
                ['user', 'Username'],
                [
                  'password',
                  object(data.email).passwordSet ? 'Replace password (optional)' : 'SMTP password',
                  'password',
                ],
                ['from', 'From address', 'email'],
                ['to', 'Recipient', 'email'],
              ]}
            />
            <button
              className="action"
              disabled={changed}
              onClick={() =>
                run(async () => str((await request('settings/verify-email', 'POST')).data.message))
              }
            >
              <MailCheck />
              Verify saved connection
            </button>
          </>
        ) : tab === 'analytics' ? (
          <Child {...props} name="analytics" fields={[['googleMeasurementId', 'Google measurement ID']]} />
        ) : (
          <Child
            {...props}
            name="images"
            fields={[
              ['profileImage', 'Portrait', 'image:profile'],
              ['backgroundImage', 'Brush background', 'image:background'],
            ]}
          />
        )}
      </>
    );
  if (panel === 'subscriptions') {
    const settings = object(data.settings);
    const time = str(settings.defaultReminderTime) || '09:00';
    const recipient = str(settings.recipientEmail) || 'the saved SMTP recipient';
    const scan = (dryRun: boolean) =>
      run(async () => {
        const result = (await request('subscriptions/reminders/run', 'POST', { dryRun })).data;
        setDue(rows(result.due));
        if (!dryRun) await reload();
        return str(result.message);
      });
    return (
      <>
        {tabs({ services: 'Services', automation: 'Reminder settings', history: 'Delivery history' })}
        {tab === 'automation' ? (
          <>
            <Child
              {...props}
              name="settings"
              fields={[
                ['enabled', 'Enable reminders', 'check'],
                ['digest', 'Group into one email', 'check'],
                ['recipientEmail', 'Recipient email', 'email'],
                'timezone',
                ['defaultReminderTime', 'Default time', 'time'],
              ]}
            />
            <div className="inline">
              <button disabled={changed} onClick={() => scan(true)}>
                <Play />
                Dry run
              </button>
              <button
                disabled={changed}
                onClick={() => {
                  if (confirm('Send all due reminders to ' + recipient + ' now?')) scan(false);
                }}
              >
                <Send />
                Send due reminders
              </button>
              <button
                disabled={changed}
                onClick={() => {
                  if (confirm('Send a test email to ' + recipient + '?'))
                    run(async () =>
                      str((await request('subscriptions/test-email', 'POST', {})).data.message)
                    );
                }}
              >
                <TestTube />
                Test email
              </button>
            </div>
            {due && (
              <div>
                <h3>Last check: {due.length} due</h3>
                {due.map((d, i) => (
                  <p key={i}>
                    {str(d.subscriptionName)} / {str(d.renewalDate)}
                  </p>
                ))}
              </div>
            )}
          </>
        ) : tab === 'history' ? (
          <>
            <h3>Recent deliveries</h3>
            {rows(data.reminderHistory)
              .slice(-100)
              .reverse()
              .map((d, i) => (
                <div className="line item" key={i}>
                  {str(d.subscriptionName)}
                  <small>{date(str(d.sentAt))}</small>
                </div>
              ))}
            {!rows(data.reminderHistory).length && <p className="quiet">No deliveries yet.</p>}
          </>
        ) : (
          <>
            <label className="filter">
              Status
              <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                <option value="">All statuses</option>
                {['active', 'due-week', 'due-soon', 'expired', 'paused', 'cancelled', 'archived'].map((s) => (
                  <option key={s} value={s}>
                    {label(s)}
                  </option>
                ))}
              </select>
            </label>
            <Nested
              {...props}
              name="subscriptions"
              title="Subscriptions"
              singular="subscription"
              limit={500}
              searchable
              filter={filter}
              empty={() => ({
                ...identity(),
                status: 'active',
                currency: 'USD',
                cost: 0,
                autoRenew: false,
                billingCycle: 'yearly',
                reminders: [60, 30, 14, 7, 1].map((days) => reminder(time, days)),
              })}
              fields={[
                'name',
                'provider',
                'category',
                'client',
                ['accountEmail', 'Account email', 'email'],
                ['renewalDate', 'Renewal date', 'date'],
                ['status', 'Status', 'select', ['active', 'paused', 'cancelled', 'archived']],
                [
                  'billingCycle',
                  'Billing cycle',
                  'select',
                  ['monthly', 'quarterly', 'semiannual', 'yearly', 'biennial', 'custom'],
                ],
                ['cost', 'Cost', 'number'],
                'currency',
                ['autoRenew', 'Automatic renewal', 'check'],
                ['serviceUrl', 'Service URL', 'url'],
                ['renewalUrl', 'Renewal URL', 'url'],
                ['notes', 'Notes', 'long'],
              ]}
              extra={(p) => (
                <Nested
                  {...p}
                  name="reminders"
                  title="Reminders"
                  singular="reminder"
                  limit={20}
                  empty={() => reminder(time)}
                  fields={[
                    ['offsetDays', 'Days before renewal', 'number'],
                    ['time', 'Time (' + str(settings.timezone) + ')', 'time'],
                    ['enabled', 'Enabled', 'check'],
                  ]}
                />
              )}
            />
          </>
        )}
      </>
    );
  }
  return null;
}

export function Password({ run, request }: { run: EditorProps['run']; request: Request }) {
  const [fields, set] = useState<RecordData>({});
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          if (!fields.newPassword || fields.newPassword !== fields.repeat)
            throw new Error('New passwords must match.');
          const result = await request('password', 'POST', {
            currentPassword: fields.currentPassword,
            newPassword: fields.newPassword,
          });
          set({});
          return str(result.data.message);
        });
      }}
    >
      <Fields
        data={fields}
        set={set}
        fields={[
          ['currentPassword', 'Current password', 'password'],
          ['newPassword', 'New password (12+ characters)', 'password'],
          ['repeat', 'Confirm new password', 'password'],
        ]}
        media={{ choose: () => {}, upload: () => {} }}
      />
      <button type="submit" className="primary action">
        <ShieldCheck />
        Change password
      </button>
    </form>
  );
}
