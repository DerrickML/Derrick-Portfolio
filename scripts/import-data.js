const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { CONTENT_SECTIONS } = require('../lib/admin-storage');
const { validate, validateSite, validateSubscriptions } = require('../lib/content');
const { connect, transaction } = require('../lib/mysql-storage');

function loadContent(dir, includeSecrets = false) {
    const result = {};
    for (const section of CONTENT_SECTIONS) {
        const raw = JSON.parse(fs.readFileSync(path.join(dir, section + '.json'), 'utf8'));
        if (section === 'site') result.site = validateSite(raw);
        else if (section === 'subscriptions') {
            const history = raw.reminderHistory || [];
            if (!Array.isArray(history) || history.some(item => typeof item?.key !== 'string' || typeof item.sentAt !== 'string')) {
                throw new Error('Invalid reminder history');
            }
            result.subscriptions = { ...validateSubscriptions(raw), reminderHistory: history };
        } else result[section] = validate(section, raw);
    }
    delete result.settings.email.password;
    const secrets = includeSecrets ? JSON.parse(fs.readFileSync(path.join(dir, 'secrets.json'), 'utf8')) : {};
    result.secrets = Object.fromEntries(['emailPassword', 'cronSecret', 'adminPasswordHash'].map(key => [key, secrets[key] || '']));
    return result;
}

async function importData(pool, content) {
    await transaction(pool, async db => {
        const [existing] = await db.query('SELECT section FROM portfolio_sections LIMIT 1 FOR UPDATE');
        if (existing.length) throw new Error('Database already contains portfolio data. Import into an empty database.');
        for (const [section, value] of Object.entries(content)) {
            await db.execute('INSERT INTO portfolio_sections(section,version,payload) VALUES(?,?,?)',
                [section, randomUUID(), JSON.stringify(value)]);
        }
        const [rows] = await db.query('SELECT section,payload FROM portfolio_sections');
        require('node:assert/strict').deepEqual(Object.fromEntries(rows.map(row => [row.section, row.payload])), content);
    });
}

async function main() {
    require('dotenv').config();
    const content = loadContent(process.env.DATA_DIR || path.join(__dirname, '../data'), process.argv.includes('--include-secrets'));
    if (process.argv.includes('--check')) return console.log('Validated all nine sections. No database writes.');
    const pool = connect();
    try {
        const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
        if (process.argv.includes('--init')) {
            for (const statement of schema.split(';').filter(s => s.trim())) await pool.query(statement);
        }
        await importData(pool, content);
        console.log('Imported and verified all nine sections and the private credentials record.');
    } finally { await pool.end(); }
}

if (require.main === module) main().catch(error => {
    console.error('Import failed:', error.code || error.fields?.map(f => f.path) || error.message);
    process.exitCode = 1;
});
module.exports = { loadContent, importData };
