import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { seed } from './seed.js';

const path = process.env.DB_PATH || 'data/dragoman.db';
if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });

export const db = new DatabaseSync(path);
db.exec(`
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 4000;

CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, price_cents INTEGER NOT NULL,
  daily_limit INTEGER NOT NULL, max_chars INTEGER NOT NULL,
  files INTEGER NOT NULL, favourites INTEGER NOT NULL, history INTEGER NOT NULL, priority INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  plan TEXT NOT NULL DEFAULT 'free' REFERENCES plans(id), plan_until INTEGER,
  blocked INTEGER NOT NULL DEFAULT 0,
  target TEXT NOT NULL DEFAULT 'es', tone TEXT NOT NULL DEFAULT 'neutral', tz TEXT NOT NULL DEFAULT '',
  keep_history INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, last_seen INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS resets (
  id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS usage (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL, guest TEXT,
  kind TEXT NOT NULL, chars INTEGER NOT NULL DEFAULT 0, tokens INTEGER NOT NULL DEFAULT 0, ms INTEGER NOT NULL DEFAULT 0,
  engine TEXT NOT NULL DEFAULT 'gemini', ok INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS usage_user ON usage(user_id, created_at);
CREATE INDEX IF NOT EXISTS usage_guest ON usage(guest, created_at);
CREATE INDEX IF NOT EXISTS usage_time ON usage(created_at);
CREATE TABLE IF NOT EXISTS translations (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, source TEXT NOT NULL, target TEXT NOT NULL, tone TEXT NOT NULL,
  input TEXT NOT NULL, output TEXT NOT NULL, fav INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS translations_user ON translations(user_id, created_at);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, ref TEXT NOT NULL UNIQUE, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL, plan TEXT NOT NULL, amount_cents INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL CHECK (status IN ('paid','declined','refunded')), last4 TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL, email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 0, read INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY, user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL, body TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER PRIMARY KEY, q TEXT NOT NULL, a TEXT NOT NULL, sort INTEGER NOT NULL DEFAULT 0, published INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS pages (slug TEXT PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS errors (
  id INTEGER PRIMARY KEY, source TEXT NOT NULL, message TEXT NOT NULL, created_at INTEGER NOT NULL
);
`);

const cache = new Map();
const prep = (sql) => cache.get(sql) ?? (cache.set(sql, db.prepare(sql)), cache.get(sql));
export const get = (sql, ...a) => prep(sql).get(...a);
export const all = (sql, ...a) => prep(sql).all(...a);
export const run = (sql, ...a) => prep(sql).run(...a);

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

seed({ get, run });

// Payment and contact records outlive an account, but nothing in them points to the person any more.
export const deleteUser = (id) => tx(() => {
  run("UPDATE payments SET email = 'deleted account' WHERE user_id = ?", id);
  run('DELETE FROM messages WHERE user_id = ?', id);
  return run('DELETE FROM users WHERE id = ?', id);
});

export const setting = (key) => get('SELECT value FROM settings WHERE key = ?', key)?.value ?? '';
export const plan = (id) => get('SELECT * FROM plans WHERE id = ?', id);

// Messages only: never the text a visitor is translating, and never credentials.
export function logError(source, err) {
  const message = String(err?.message ?? err).slice(0, 500);
  console.error(`[${source}]`, err?.expected ? message : err);
  run('INSERT INTO errors (source, message, created_at) VALUES (?,?,?)', source, message, Date.now());
  run('DELETE FROM errors WHERE id <= (SELECT MAX(id) FROM errors) - 1000');
}
