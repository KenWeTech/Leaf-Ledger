const { DatabaseSync } = require('node:sqlite');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const bcrypt = require('bcrypt');
const session = require('express-session');
const { dataDir } = require('./database');
const db = new DatabaseSync(path.join(dataDir, 'accounts.sqlite'));
db.exec(`CREATE TABLE IF NOT EXISTS account (id INTEGER PRIMARY KEY CHECK(id=1), username TEXT NOT NULL, hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (sid TEXT PRIMARY KEY, data TEXT NOT NULL, expires INTEGER NOT NULL);`);
const account = () => db.prepare('SELECT * FROM account WHERE id=1').get();
function create(username, hash) {
    return db.prepare('INSERT OR IGNORE INTO account(id,username,hash) VALUES(1,?,?)').run(username,hash).changes === 1;
}
function secret() {
    if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
    db.prepare('INSERT OR IGNORE INTO settings VALUES(?,?)').run('session_secret',randomBytes(48).toString('hex'));
    return db.prepare('SELECT value FROM settings WHERE key=?').get('session_secret').value;
}
class Store extends session.Store {
    get(sid, cb) { try { const row = db.prepare('SELECT data FROM sessions WHERE sid=? AND expires>?').get(sid,Date.now()); cb(null,row ? JSON.parse(row.data) : null); } catch(e) { cb(e); } }
    set(sid, value, cb=()=>{}) { try { const now=Date.now(); db.prepare('DELETE FROM sessions WHERE expires<=?').run(now); db.prepare('INSERT OR REPLACE INTO sessions VALUES(?,?,?)').run(sid,JSON.stringify(value),value.cookie.expires ? new Date(value.cookie.expires).getTime() : now+7200000); cb(); } catch(e) { cb(e); } }
    destroy(sid,cb=()=>{}) { try { db.prepare('DELETE FROM sessions WHERE sid=?').run(sid); cb(); } catch(e) { cb(e); } }
    touch(sid,value,cb=()=>{}) { try { db.prepare('UPDATE sessions SET expires=? WHERE sid=?').run(value.cookie.expires ? new Date(value.cookie.expires).getTime() : Date.now()+7200000,sid); cb(); } catch(e) { cb(e); } }
}
function update(username,hash,version) { return db.prepare('UPDATE account SET username=?,hash=?,version=version+1 WHERE id=1 AND version=?').run(username,hash,version).changes === 1; }
module.exports = { account, create, secret, Store, update, bcrypt };
