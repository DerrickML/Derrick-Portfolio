import { chromium, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createServer, request } from 'node:http';
import { PDFDocument } from 'pdf-lib';

const require = createRequire(import.meta.url);
const password = randomUUID();
const username = 'preview';
const { validate } = require('../../lib/content');
const data = {
  profile: validate('profile', {
    name: 'Test Author',
    tagline: 'Software developer',
    meta: { description: 'Portfolio' },
  }),
  contact: validate('contact', { address: 'Kampala' }),
  projects: validate('projects', [
    { id: 'proj-001', title: 'Smart irrigation', category: 'Hardware', description: 'A connected sensor.' },
    { id: 'proj-002', title: 'Portfolio', category: 'Web', description: 'A personal portfolio.' },
  ]),
  resume: validate('resume', {
    summary: { text: 'Developer' },
    areasOfInterest: {},
    experience: [{ title: 'Engineer', period: '2020 - present', bullets: ['Built a product'] }],
  }),
  skills: [{ name: 'TypeScript', percentage: 90 }],
  interests: [],
  site: { testimonials: { sourceUrl: '' } },
  settings: {
    email: { host: '', port: 465, secure: true, user: '', to: '', from: '' },
    analytics: { googleMeasurementId: '' },
  },
  subscriptions: { settings: { enabled: false }, subscriptions: [], reminderHistory: [] },
  secrets: {},
};
const root = mkdtempSync(join(tmpdir(), 'dm-browser-'));
for (const [key, value] of Object.entries(data))
  writeFileSync(join(root, key + '.json'), JSON.stringify(value));
Object.assign(process.env, {
  NODE_ENV: 'test',
  PORTFOLIO_TEST_MYSQL: '0',
  DATA_DIR: root,
  UPLOADS_DIR: join(root, 'uploads'),
  SESSION_SECRET: randomUUID(),
  ADMIN_USERNAME: username,
  ADMIN_PASSWORD_HASH: require('bcryptjs').hashSync(password, 4),
  EMAIL_USERNAME: '',
  EMAIL_PASSWORD: '',
  CRON_SECRET: '',
});
const reviews = [
  {
    name: 'Sam Okello',
    title: 'Product lead',
    quote:
      'Derrick mapped out the whole workflow with us. We went from a weekly spreadsheet to a dashboard the team can use every morning.',
  },
  { name: 'Jo Ayo', title: 'Operations director', quote: 'The handover was clear and thorough. '.repeat(38) },
  {
    name: 'Alex Kato',
    title: 'Software engineer',
    quote:
      'I appreciated the attention to accessibility, especially for people who rely on a keyboard. Every screen felt considered.',
  },
  { name: 'Ryan Adams', title: 'Project manager', quote: 'Our site is fast and easy to update.' },
  { name: 'Kim Baker', title: 'Designer', quote: 'A pleasure to work with.' },
];
let feed = reviews;
require('../../lib/outbound').publicFetch = async (url) => {
  if (url !== 'https://example.test/reviews') throw new Error('Unknown test feed');
  return { ok: true, data: feed };
};
const { app } = require('../../server');
const backend = app.listen(0, '127.0.0.1');
await once(backend, 'listening');
const port = backend.address().port;
const child = spawn(
  process.execPath,
  ['node_modules/next/dist/bin/next', 'start', '-p', '3197', '-H', '127.0.0.1'],
  {
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      PORTFOLIO_API: 'http://127.0.0.1:' + port,
    },
    stdio: 'inherit',
  }
);
const proxy = createServer((req, res) => {
  const target = /^\/(api\/|assets\/|send-email$)/.test(req.url) ? port : 3197;
  const upstream = request(
    { host: '127.0.0.1', port: target, path: req.url, headers: req.headers, method: req.method },
    (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    }
  );
  upstream.on('error', () => {
    res.writeHead(503);
    res.end();
  });
  req.pipe(upstream);
});
proxy.listen(0, '127.0.0.1');
await once(proxy, 'listening');
const baseURL = 'http://127.0.0.1:' + proxy.address().port;
const errors = [];
let browser;
try {
  for (let i = 0; i < 80; i++) {
    if (child.exitCode !== null) throw new Error('Test frontend unavailable');
    if ((await fetch(baseURL + '/robots.txt')).ok) break;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  browser = await chromium.launch({ channel: process.platform === 'win32' ? 'chrome' : undefined });
  mkdirSync('../tmp', { recursive: true });
  const page = await browser.newPage({ baseURL, colorScheme: 'light', reducedMotion: 'reduce' });
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') console.log(msg.text().slice(0, 150));
  });
  page.setDefaultTimeout(9000);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.locator('time').filter({ hasText: /:/ }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('body')).toHaveJSProperty('scrollWidth', width);
    await expect(page.locator('.portrait')).toHaveJSProperty('complete', true);
    if ([1440, 390].includes(width)) await page.screenshot({ path: '../tmp/home-' + width + '.png' });
    if (width === 390) {
      await page.locator('#menu').focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('nav a').first()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.locator('#menu')).toBeFocused();
    }
  }
  await page.getByTitle('Switch to dark theme').click();
  await page.locator('#projects').scrollIntoViewIfNeeded();
  await page.screenshot({ path: '../tmp/work-dark.png' });
  await page.locator('.filters button').nth(1).click();
  await expect(page.locator('.projects article')).toHaveCount(1);
  await page.locator('.projects h3 a').first().click();
  await expect(page.locator('.detail h1')).toBeVisible();
  await page.goto('/resume');
  await expect(page.locator('details').first()).toBeVisible();
  const pdf = await page.request.get('/resume.pdf');
  console.log('Resume pages:', (await PDFDocument.load(await pdf.body())).getPageCount());
  await page.setViewportSize({ width: 1366, height: 900 });
  const section = (key) => page.locator('aside [data-section=' + key + ']').click();
  const click = (name) => page.getByRole('button', { name, exact: true }).last().click();
  const save = async () => {
    await page.click('#save-current');
    await expect(page.locator('#save-status')).toContainText('Saved');
  };
  page.on('dialog', (dialog) => dialog.accept());
  await page.addInitScript(() => {
    window.addEventListener('message', (event) => {
      if (event.data?.type === 'portfolio-preview-data') window.previewData = event.data.payload;
    });
  });
  await page.route(
    '**/api/admin/portfolio/skills',
    (route) => route.fulfill({ status: 503, contentType: 'text/html', body: 'Offline' }),
    { times: 1 }
  );
  await page.goto('/admin');
  await expect(page.locator('.login-form button[type=submit]')).toBeEnabled();
  await page.screenshot({ path: '../tmp/login.png' });
  await page.fill('[name=username]', username);
  await page.fill('input[type=password]', password);
  await page.click('.login-form button[type=submit]');
  await expect(page.locator('.metrics')).toBeVisible();
  await expect(page.locator('#preview-btn')).toBeDisabled();
  await section('appearance');
  await page.fill('[data-field=displayName]', 'Local Preview');
  await click('Retry');
  await expect(page.locator('[data-field=displayName]')).toHaveValue('Local Preview');
  await section('overview');
  await page.screenshot({ path: '../tmp/overview.png' });
  await section('appearance');
  await page.click('#preview-btn');
  await expect(page.frameLocator('iframe').locator('h1')).toContainText('Local');
  const preview = await page.locator('iframe').evaluate((frame) => frame.contentWindow.previewData);
  expect(preview).not.toHaveProperty('subscriptions');
  expect(preview).not.toHaveProperty('secrets');
  expect(Object.keys(preview.settings).sort()).toEqual(['analytics', 'images']);
  await click('Phone');
  await click('Close');
  await page.reload();
  await expect(page.locator('[data-field=displayName]')).toBeDisabled();
  await click('Resume draft');
  await save();
  await section('testimonials');
  await page.fill('[data-field=sourceUrl]', 'https://example.test/reviews');
  await page.screenshot({ path: '../tmp/slider-settings.png' });
  await page.click('#preview-btn');
  const frame = page.frameLocator('iframe');
  await expect(frame.locator('.review-slide')).toHaveCount(5);
  await expect(frame.locator('#testimonials')).toBeInViewport();
  await expect(frame.locator('#testimonials')).toHaveAttribute('data-columns', '3');
  await click('Phone');
  await expect(frame.locator('.review-slide').first()).toBeInViewport();
  await click('Close');
  expect((await (await page.request.get('/api/site')).json()).testimonials.sourceUrl).toBe('');
  await page.selectOption('[data-field=direction]', 'right');
  await page.selectOption('[data-field=layout]', 'comfortable');
  await page.selectOption('[data-field=style]', 'accent');
  await page.getByRole('slider', { name: 'Speed' }).press('End');
  await save();
  const slider = (await (await page.request.get('/api/site')).json()).testimonials;
  expect(slider.speed).toBe(80);
  expect(slider.direction).toBe('right');
  await section('profile');
  const profilePath = '/api/admin/portfolio/profile';
  const profile = await page.request.get(profilePath);
  const { csrfToken } = await (await page.request.get('/api/admin/check')).json();
  const concurrent = await page.request.put(profilePath, {
    headers: { 'X-CSRF-Token': csrfToken, 'If-Match': profile.headers()['x-data-version'] },
    data: { ...(await profile.json()), name: 'Other editor' },
  });
  expect(concurrent.status()).toBe(200);
  await page.fill('[data-field=name]', 'Stale edit');
  await page.click('#save-current');
  await expect(page.locator('.studio [role=alert]')).toContainText('another session');
  await expect(page.locator('[data-field=name]')).toHaveValue('Stale edit');
  await page.getByTitle('Reload latest version').click();
  await expect(page.locator('[data-field=name]')).toHaveValue('Other editor');
  await section('projects');
  await click('Add project');
  await page.fill('[data-field=title]', 'New project');
  await page.route(
    '**/api/admin/uploads/project',
    (route) => route.fulfill({ status: 400, json: { error: 'Upload failed.' } }),
    { times: 1 }
  );
  await page.locator('dialog input[type=file]').setInputFiles('../public/assets/img/favicon.png');
  await expect(page.locator('dialog [role=alert]')).toContainText('Upload failed.');
  await page.locator('dialog input[type=file]').setInputFiles('../public/assets/img/favicon.png');
  await expect(page.locator('[data-field=image]')).toHaveValue(/assets\/uploads/);
  await click('Apply to draft');
  await save();
  await section('subscriptions');
  await click('Add subscription');
  await page.fill('[data-field=name]', 'Private service');
  await page.fill('[data-field=renewalDate]', '2031-02-01');
  await click('Add reminder');
  await page.fill('[data-field=offsetDays]', '12');
  await page.getByRole('dialog', { name: 'New reminder' }).getByText('Apply to draft').click();
  await click('Apply to draft');
  await expect(page.locator('.item-name')).toContainText('Private service');
  expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Private service');
  await save();
  const savedSubscription = (await (await page.request.get('/api/admin/subscriptions')).json())
    .subscriptions[0];
  expect(savedSubscription.autoRenew).toBe(false);
  expect(savedSubscription.reminders).toHaveLength(6);
  await click('Reminder settings');
  await click('Dry run');
  await expect(page.getByText('Last check: 0 due')).toBeVisible();
  await section('recovery');
  await click('Create snapshot');
  await expect(page.locator('.revision').first()).toContainText('Manual snapshot');
  await section('overview');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: '../tmp/admin-mobile.png' });
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.getByTitle('Open menu').click();
  await page.locator('dialog [data-section=projects]').click();
  await expect(page.locator('.workarea h1')).toContainText('Projects');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 390);
  await page.getByTitle('Open menu').click();
  await page.locator('dialog [title="Sign out"]').click();
  await expect(page.locator('.login-form')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Local');
  const reviewsSection = page.locator('#testimonials');
  // Embla wraps the track transform at the loop boundary while the card moves continuously.
  const position = () => page.locator('.review-slide').first().evaluate((el) => el.getBoundingClientRect().left);
  await reviewsSection.scrollIntoViewIfNeeded();
  await expect(reviewsSection).toHaveAttribute('data-style', 'accent');
  await expect(reviewsSection).toHaveAttribute('data-columns', '2');
  await expect(page.getByTitle('Play slider')).toBeVisible();
  const stopped = await position();
  await page.waitForTimeout(240);
  expect(await position()).toBe(stopped);
  await reviewsSection.screenshot({ path: '../tmp/slider-mobile.png' });
  await click('Next testimonial');
  await expect(page.locator('.review-slide').nth(1)).toBeInViewport({ ratio: 0.85 });
  await page.getByLabel('Read full testimonial Jo Ayo').click();
  await expect(page.locator('dialog blockquote')).toHaveText(reviews[1].quote.trim());
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.mouse.move(0, 0);
  await page.reload();
  await reviewsSection.scrollIntoViewIfNeeded();
  await expect(page.getByTitle('Pause slider')).toBeVisible();
  const start = await position();
  await expect.poll(position).toBeGreaterThan(start + 5);
  await page.locator('.review-viewport').hover();
  await page.waitForTimeout(180);
  const hovered = await position();
  await page.waitForTimeout(240);
  expect(await position()).toBe(hovered);
  await page.mouse.move(0, 0);
  await expect.poll(position).toBeGreaterThan(hovered + 3);
  await click('Pause slider');
  await expect
    .poll(() =>
      page.locator('.review-slide figure').evaluateAll((cards) => {
        const left = document.querySelector('.review-viewport').getBoundingClientRect().left;
        return Math.min(...cards.map((card) => Math.abs(card.getBoundingClientRect().left - left)));
      })
    )
    .toBeLessThan(1);
  await reviewsSection.screenshot({ path: '../tmp/slider-desktop.png' });
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 1366);
  feed = reviews.slice(0, 2);
  await page.reload();
  await reviewsSection.scrollIntoViewIfNeeded();
  await expect(reviewsSection).toHaveAttribute('data-columns', '1');
  await expect(page.getByTitle('Pause slider')).toBeVisible();
  const twoStart = await position();
  await expect.poll(position).toBeGreaterThan(twoStart + 4);
  feed = reviews.slice(0, 1);
  await page.reload();
  await expect(page.locator('.review-slide')).toHaveCount(1);
  await expect(page.locator('.review-controls')).toHaveCount(0);
  feed = [];
  await Promise.all([page.waitForResponse('**/api/testimonials'), page.reload()]);
  await expect(reviewsSection).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log(
    'Responsive layout, navigation, theme, project, resume, testimonials, admin sign-in, draft and publish passed'
  );
} catch (error) {
  if (process.env.GITHUB_ACTIONS) {
    const line = error.stack?.match(/browser\.mjs:(\d+)/)?.[1] || 1;
    const message = error.message.slice(0, 500).replaceAll('%', '%25').replaceAll('\r', '').replaceAll('\n', '%0A');
    console.error(`::error file=web/scripts/browser.mjs,line=${line}::${message}`);
  }
  throw error;
} finally {
  await browser?.close();
  child.kill();
  for (const server of [backend, proxy]) {
    server.close();
    server.closeAllConnections();
  }
  rmSync(root, { recursive: true, force: true, maxRetries: 4 });
}
