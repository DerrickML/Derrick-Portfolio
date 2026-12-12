const { randomUUID } = require('node:crypto');
const mysql = require('mysql2/promise');
const session = require('express-session');

function connect() {
    const { DB_HOST, DB_SOCKET, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
    if (!DB_NAME || !DB_USER || !DB_PASSWORD) throw new Error('Configure DB_NAME, DB_USER and DB_PASSWORD first.');
    return mysql.createPool({
        host: DB_HOST || '127.0.0.1', socketPath: DB_SOCKET || undefined, port: Number(DB_PORT || 3306),
        serverPublicKey: process.env.DB_PUBLIC_KEY_FILE
            ? require('node:fs').readFileSync(process.env.DB_PUBLIC_KEY_FILE, 'utf8') : undefined,
        user: DB_USER, password: DB_PASSWORD, database: DB_NAME,
        charset: 'utf8mb4', timezone: 'Z', connectionLimit: 6, queueLimit: 100, connectTimeout: 5000,
    });
}

async function transaction(pool, work) {
    const connection = await pool.getConnection();
    try {
        await connection.beginTransaction();
        const result = await work(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
}

class Sessions extends session.Store {
    constructor(pool) {
        super();
        this.pool = pool;
        this.cleanup = setInterval(() => pool.query('DELETE FROM portfolio_sessions WHERE expires <= ?', [Date.now()])
            .catch(error => console.error('Session cleanup failed', error.code)), 3600000).unref();
    }
    get(sid, done) {
        this.pool.execute('SELECT payload FROM portfolio_sessions WHERE sid=? AND expires>?', [sid, Date.now()])
            .then(([[row]]) => done(null, row?.payload), done);
    }
    set(sid, data, done) {
        const expires = new Date(data.cookie.expires).getTime();
        this.pool.execute('REPLACE INTO portfolio_sessions (sid,expires,payload) VALUES (?,?,?)',
            [sid, expires, JSON.stringify(data)]).then(() => done(), done);
    }
    destroy(sid, done) {
        this.pool.execute('DELETE FROM portfolio_sessions WHERE sid=?', [sid]).then(() => done(), done);
    }
}

function conflict() {
    return Object.assign(new Error('Content changed. Reload this section before saving.'), { status: 409 });
}

function mysqlStorage(pool) {
    async function read(section, db = pool, lock = false) {
        const [[row]] = await db.execute('SELECT payload AS data, version, saved_at AS savedAt FROM portfolio_sections WHERE section=?'
            + (lock ? ' FOR UPDATE' : ''), [section]);
        return row || { version: 'missing', savedAt: null };
    }
    async function write(section, data, db = pool) {
        const version = randomUUID();
        await db.execute('INSERT INTO portfolio_sections (section,payload,version) VALUES (?,?,?) '
            + 'ON DUPLICATE KEY UPDATE payload=?,version=?,saved_at=CURRENT_TIMESTAMP(3)',
        [section, JSON.stringify(data), version, JSON.stringify(data), version]);
    }
    async function snapshot(db, section, reason, previous) {
        if (previous.data === undefined) return null;
        const id = randomUUID();
        await db.execute('INSERT INTO portfolio_revisions (id,section,reason,payload) VALUES (?,?,?,?)',
            [id, section, reason, JSON.stringify(previous.data)]);
        const [[cutoff]] = await db.execute('SELECT sequence_id FROM portfolio_revisions WHERE section=? ORDER BY sequence_id DESC LIMIT 1 OFFSET 30', [section]);
        if (cutoff) await db.execute('DELETE FROM portfolio_revisions WHERE section=? AND sequence_id<=?', [section, cutoff.sequence_id]);
        return id;
    }
    async function save(section, data, reason = 'Before save', expected, secretPatch) {
        return transaction(pool, async db => {
            const previous = await read(section, db, true);
            if (expected !== previous.version) throw conflict();
            await snapshot(db, section, reason, previous);
            await write(section, data, db);
            if (secretPatch) await patchSecrets(secretPatch, db);
            return read(section, db);
        });
    }
    async function patchSecrets(patch, db, previousHash) {
        if (!db) return transaction(pool, connection => patchSecrets(patch, connection, previousHash));
        const { data } = await read('secrets', db, true);
        if (!data) throw new Error('Missing credential store');
        if (previousHash && (data.adminPasswordHash || process.env.ADMIN_PASSWORD_HASH) !== previousHash) throw conflict();
        await write('secrets', { ...data, ...patch }, db);
    }
    async function revisions(includeData = false) {
        const [rows] = await pool.query('SELECT id, section, reason, created_at AS createdAt'
            + (includeData ? ', payload AS data' : '') + ' FROM portfolio_revisions ORDER BY sequence_id DESC');
        return rows;
    }
    async function readRevision(id) {
        const [[row]] = await pool.execute('SELECT id,section,reason,created_at AS createdAt,payload AS data FROM portfolio_revisions WHERE id=?', [id]);
        if (!row) throw Object.assign(new Error('Revision not found.'), { status: 404 });
        return row;
    }
    async function record(action, detail = '') {
        await pool.execute('INSERT INTO portfolio_activity (id,action,detail) VALUES (?,?,?)', [randomUUID(), action, detail]);
        await pool.query('DELETE FROM portfolio_activity WHERE sequence_id < (SELECT cutoff FROM (SELECT sequence_id AS cutoff FROM portfolio_activity ORDER BY sequence_id DESC LIMIT 1 OFFSET 199) AS keep_recent)');
    }
    async function activity() {
        const [rows] = await pool.query('SELECT id,recorded_at AS at,action,detail FROM portfolio_activity ORDER BY sequence_id DESC LIMIT 30');
        return rows;
    }
    async function snapshots(sections) {
        return transaction(pool, async db => {
            const ids = [];
            for (const section of sections) ids.push(await snapshot(db, section, 'Manual snapshot', await read(section, db, true)));
            return ids.filter(Boolean);
        });
    }
    async function all(sections) {
        const [rows] = await pool.query('SELECT section,payload FROM portfolio_sections WHERE section IN (?)', [sections]);
        return Object.fromEntries(rows.map(row => [row.section, row.payload]));
    }
    return { read, write, save, patchSecrets, revisions, readRevision, record, activity, snapshots, all, sessions: new Sessions(pool) };
}

module.exports = { connect, transaction, mysqlStorage };
