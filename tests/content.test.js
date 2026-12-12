const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validate, validateSite, safeUrl } = require('../lib/content');
const { isPublicAddress, publicFetch } = require('../lib/outbound');

test('portfolio schemas reject malformed types and out-of-range values', () => {
    assert.throws(() => validate('projects', {}), error => error.status === 400);
    assert.throws(() => validate('skills', [{ name: 'Testing', percentage: 101 }]), error => error.fields[0].path === '0.percentage');
    assert.throws(() => validate('skills', [{ name: 'Testing', percentage: '50' }]));
    assert.throws(() => validate('interests', [{ name: 'Test', icon: 'bi bi-code-slash', color: 'red;display:none' }]));
});

test('rich text keeps supported formatting and removes scripts and unsafe attributes', () => {
    const profile = validate('profile', { name: 'Test', meta: {}, aboutText: '<strong>Safe</strong><script>alert(1)</script><a href="javascript:alert(1)" onclick="alert(2)">Link</a><span style="display:none">Visible</span>' });
    assert.equal(profile.aboutText, '<strong>Safe</strong><a>Link</a><span>Visible</span>');
    assert.equal(profile.name, 'Test');
});

test('project links reject executable protocols, credentials, duplicate IDs and reversed dates', () => {
    const project = { id: 'test', title: 'Test' };
    for (const liveUrl of ['javascript:alert(1)', 'data:text/html,hello', 'https://user:password@example.com', '//example.com']) assert.throws(() => validate('projects', [{ ...project, liveUrl }]));
    assert.throws(() => validate('projects', [project, project]));
    assert.throws(() => validate('projects', [{ ...project, startDate: '2026-06', endDate: '2026-05' }]));
    assert.equal(validate('projects', [{ ...project, startDate: '2026-06', endDate: '' }])[0].startDate, '2026-06');
});

test('image paths cannot escape assets or introduce another protocol', () => {
    assert.equal(safeUrl('assets/uploads/project/test.webp', true), 'assets/uploads/project/test.webp');
    for (const input of ['../data/secrets.json', 'assets/../admin.html', 'assets/%2e%2e/secrets', 'file:///etc/passwd', 'assets\\image.png']) assert.equal(safeUrl(input, true), '');
});

test('site navigation only accepts existing unique targets', () => {
    assert.throws(() => validateSite({ navigation: [{ id: 'home', href: '#header"]script' }] }));
    assert.throws(() => validateSite({ testimonials: { sourceUrl: 'file:///private' } }));
});

test('legacy testimonial feeds gain slider defaults and reject invalid controls', () => {
    const sourceUrl = 'https://example.com/quotes';
    const { testimonials } = validateSite({ testimonials: { sourceUrl } });
    assert.equal(testimonials.sourceUrl, sourceUrl);
    assert.equal(testimonials.autoplay, true);
    assert.equal(testimonials.pauseOnHover, true);
    assert.equal(testimonials.speed, 28);
    for (const invalid of [{ speed: 0 }, { speed: 81 }, { speed: '28' }, { direction: 'up' }, { autoplay: 'false' },
        { pauseOnHover: null }, { showTitle: 1 }, { layout: 'unknown' }, { style: 'bad' }, { avatar: 'bad' }]) {
        assert.throws(() => validateSite({ testimonials: invalid }), error => error.status === 400);
    }
});

test('publishing validates media, slugs, dates, design and legacy content', () => {
    const article = { slug: 'my-article', title: 'Title', summary: 'Summary', body: 'Body', date: '2026-12-12' };
    assert.equal(validateSite({ insights: [article] }).insights[0].published, false);
    assert.equal(validateSite({}).design.accent, 'cobalt');
    assert.throws(() => validateSite({ insights: [article, article] }));
    for (const fields of [{ slug: '../admin' }, { date: '2026-02-31' }, { image: 'javascript:alert(1)' }]) {
        assert.throws(() => validateSite({ insights: [{ ...article, ...fields }] }));
    }
    for (const design of [{ accent: 'url()' }, { timezone: 'invalid' }, { github: 'data:text/html' }]) {
        assert.throws(() => validateSite({ design }));
    }
    const project = { title: 'Project', id: '123' };
    assert.throws(() => validate('projects', [{ ...project, gallery: ['assets/../secrets'] }]));
    assert.deepEqual(validate('projects', [project])[0].gallery, []);
});

test('outbound requests reject internal and mapped addresses before network access', async () => {
    for (const address of ['127.0.0.1', '10.0.0.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fc00::1', '192.168.1.1', '100.64.0.1']) assert.equal(isPublicAddress(address), false, address);
    assert.equal(isPublicAddress('1.1.1.1'), true);
    await assert.rejects(() => publicFetch('http://127.0.0.1/private'));
    await assert.rejects(() => publicFetch('http://[::1]/private'));
    await assert.rejects(() => publicFetch('file:///etc/passwd'));
});
