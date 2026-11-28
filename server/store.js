'use strict';
/* Storage adapter.
   - No DATABASE_URL  -> local files (server/data/db.json, server/data/media/*)  : for running on your own PC
   - DATABASE_URL set -> PostgreSQL (Neon free): one JSON document row + a media table for images.
   Render's free disk is wiped on every restart, so online everything must live in Postgres. */
const fs = require('fs');
const path = require('path');

const URL_ = process.env.DATABASE_URL;
const DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const FILE = process.env.DATA_FILE || path.join(DIR, 'db.json');
const MEDIA_DIR = path.join(path.dirname(FILE), 'media');
let pool = null;

async function init() {
  if (URL_) {
    const { Pool } = require('pg');
    pool = new Pool({ connectionString: URL_, ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false }, max: 4 });
    await pool.query('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT now())');
    await pool.query('CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data BYTEA NOT NULL, created_at TIMESTAMPTZ DEFAULT now())');
  } else {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}
const kind = () => (pool ? 'PostgreSQL' : 'ملف محلي');

async function load() {
  if (pool) {
    const r = await pool.query("SELECT v FROM kv WHERE k='db'");
    return r.rows[0] ? r.rows[0].v : null;
  }
  return fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
}

let chain = Promise.resolve();
let dirty = false;
let getDoc = null;
/* Writes are queued and coalesced: the live in-memory document is serialised at write time. */
function save(doc) {
  getDoc = doc;
  if (dirty) return chain;
  dirty = true;
  chain = chain.then(async () => {
    dirty = false;
    const s = JSON.stringify(getDoc);
    if (pool) await pool.query("INSERT INTO kv(k,v) VALUES('db',$1::jsonb) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v, updated_at=now()", [s]);
    else { fs.writeFileSync(FILE + '.tmp', s); fs.renameSync(FILE + '.tmp', FILE); }
  }).catch((e) => console.error('save failed:', e.message));
  return chain;
}
const flush = () => chain;

const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
async function putMedia(id, mime, buf) {
  if (pool) await pool.query('INSERT INTO media(id,mime,data) VALUES($1,$2,$3)', [id, mime, buf]);
  else fs.writeFileSync(path.join(MEDIA_DIR, id + '.' + EXT[mime]), buf);
}
async function getMedia(id) {
  if (pool) {
    const r = await pool.query('SELECT mime,data FROM media WHERE id=$1', [id]);
    return r.rows[0] ? { mime: r.rows[0].mime, buf: r.rows[0].data } : null;
  }
  for (const [mime, ext] of Object.entries(EXT)) {
    const p = path.join(MEDIA_DIR, id + '.' + ext);
    if (fs.existsSync(p)) return { mime, buf: fs.readFileSync(p) };
  }
  return null;
}
async function delMedia(id) {
  if (pool) { await pool.query('DELETE FROM media WHERE id=$1', [id]); return; }
  for (const ext of Object.values(EXT)) { const p = path.join(MEDIA_DIR, id + '.' + ext); if (fs.existsSync(p)) fs.unlinkSync(p); }
}
module.exports = { init, load, save, flush, putMedia, getMedia, delMedia, kind, EXT };
