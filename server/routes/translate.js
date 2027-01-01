import express, { Router } from 'express';
import mammoth from 'mammoth';
import { get, run, tx, setting, logError } from '../db.js';
import { HttpError, bad, text, oneOf, rateLimit } from '../http.js';
import { translate, translateFile, assist, configured, ASSIST_MODES, TONE_IDS } from '../gemini.js';
import { isLanguage, LANGUAGES } from '../../public/js/languages.js';
import { lookUp } from '../../public/js/phrases.js';

export const router = Router();
const codes = LANGUAGES.map((l) => l[0]);
const startOfDay = () => new Date().setUTCHours(0, 0, 0, 0);

export function quota(req) {
  const since = startOfDay();
  const used = req.user
    ? get('SELECT COUNT(*) n FROM usage WHERE user_id = ? AND ok = 1 AND created_at >= ?', req.user.id, since).n
    : get('SELECT COUNT(*) n FROM usage WHERE guest = ? AND ok = 1 AND created_at >= ?', req.guest, since).n;
  const p = req.plan;
  return { plan: p.id, planName: p.name, used, limit: p.daily_limit, left: Math.max(0, p.daily_limit - used), maxChars: p.max_chars,
    files: Boolean(p.files), favourites: Boolean(p.favourites), history: Boolean(p.history), resetsAt: since + 864e5 };
}

// The use is recorded before the engine is called and handed back if the call fails,
// so parallel requests cannot slip past the limit.
async function metered(req, kind, chars, work) {
  const started = Date.now();
  const row = tx(() => {
    if (setting('maintenance') === '1' && req.user?.role !== 'admin') throw new HttpError(503, 'maintenance', 'Translation is paused for maintenance. Please come back soon.');
    if (!req.user && setting('guests') !== '1') throw new HttpError(401, 'login_required', 'Please log in to translate.');
    const q = quota(req);
    if (q.left < 1) throw new HttpError(429, 'limit', `You have used all ${q.limit} requests for today.`, { quota: q });
    const cap = Number(setting('daily_cap'));
    if (get("SELECT COUNT(*) n FROM usage WHERE engine = 'gemini' AND ok = 1 AND created_at >= ?", startOfDay()).n >= cap) throw new HttpError(503, 'cap', 'The site has reached its daily testing limit. Please come back tomorrow.');
    return run('INSERT INTO usage (user_id, guest, kind, chars, created_at) VALUES (?,?,?,?,?)', req.user?.id ?? null, req.user ? null : req.guest, kind, chars, started).lastInsertRowid;
  });
  try {
    const r = await work();
    run('UPDATE usage SET tokens = ?, ms = ?, engine = ? WHERE id = ?', r.tokens ?? 0, Date.now() - started, r.engine ?? 'gemini', row);
    return r;
  } catch (e) {
    run('UPDATE usage SET ok = 0, ms = ? WHERE id = ?', Date.now() - started, row);
    if (e.detail) logError('gemini', { message: e.detail, expected: true });
    throw e;
  }
}
function remember(req, kind, source, target, tone, input, output) {
  if (!req.user || !req.plan.history || !req.user.keep_history) return null;
  return Number(run('INSERT INTO translations (user_id, kind, source, target, tone, input, output, created_at) VALUES (?,?,?,?,?,?,?,?)',
    req.user.id, kind, source, target, tone, input.slice(0, 20000), output.slice(0, 40000), Date.now()).lastInsertRowid);
}
function inputText(req) {
  const max = req.plan.max_chars;
  if (typeof req.body?.text === 'string' && req.body.text.trim().length > max) {
    throw new HttpError(413, 'too_long', `Your plan allows up to ${max.toLocaleString('en')} characters at a time.`, { maxChars: max });
  }
  return text(req.body, 'text', { max, label: 'Text' });
}

const perMinute = rateLimit({ max: Number(process.env.RATE_PER_MINUTE) || 20, windowMs: 60_000, name: 'requests', key: (r) => (r.user ? `u${r.user.id}` : r.ip) });

router.get('/quota', (req, res) => res.json(quota(req)));

router.post('/translate', perMinute, async (req, res) => {
  const input = inputText(req);
  const from = oneOf(req.body, 'from', ['auto', ...codes], 'auto');
  const to = oneOf(req.body, 'to', codes);
  const tone = oneOf(req.body, 'tone', TONE_IDS, 'neutral');
  const r = await metered(req, 'text', input.length, async () => {
    if (!configured()) { const hit = lookUp(input, to); if (hit) return { ...hit, engine: 'phrasebook' }; }
    return translate({ text: input, from, to, tone });
  });
  const id = remember(req, 'text', r.detected, to, tone, input, r.text);
  res.json({ id, text: r.text, detected: r.detected, engine: r.engine ?? 'gemini', quota: quota(req) });
});

router.post('/assist', perMinute, async (req, res) => {
  const input = inputText(req);
  const mode = oneOf(req.body, 'mode', ASSIST_MODES);
  const tone = oneOf(req.body, 'tone', TONE_IDS, 'neutral');
  const r = await metered(req, mode, input.length, () => assist({ text: input, mode, tone }));
  const id = remember(req, mode, r.detected, r.detected, tone, input, r.text);
  res.json({ id, text: r.text, note: r.note, detected: r.detected, quota: quota(req) });
});

const MAX_FILE = 8 * 1024 * 1024;
// Trust the bytes, not the file name or the browser's content type.
function sniff(b, name) {
  const at = (s, o = 0) => b.subarray(o, o + s.length).equals(Buffer.from(s, 'latin1'));
  if (at('%PDF-')) return 'application/pdf';
  if (at('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (at('\xff\xd8\xff')) return 'image/jpeg';
  if (at('RIFF') && at('WEBP', 8)) return 'image/webp';
  if (at('PK\x03\x04') && /\.docx$/i.test(name)) return 'docx';
  if (/\.(txt|md|csv|srt)$/i.test(name) && !b.includes(0)) return 'text';
  throw new HttpError(415, 'file_type', 'Use a PDF, Word (.docx), text file, PNG, JPEG or WebP image.');
}
const needFiles = (req, _res, next) => {
  if (!req.plan.files) throw new HttpError(403, 'premium', 'Document and image translation is part of Premium.');
  next();
};
router.post('/translate-file', needFiles, perMinute, express.raw({ type: () => true, limit: MAX_FILE }), async (req, res) => {
  const { to, tone = 'neutral' } = req.query;
  if (!isLanguage(to)) throw bad('Choose a valid target language.', 'to');
  if (!TONE_IDS.includes(tone)) throw bad('Choose a valid tone.', 'tone');
  const name = String(req.query.name ?? 'file').replace(/[^\p{L}\p{N} ._-]/gu, '').slice(-80);
  const data = req.body;
  if (!Buffer.isBuffer(data) || !data.length) throw bad('The file is empty.', 'file');
  const mime = sniff(data, name);
  let plain;
  if (mime === 'text') plain = data.toString('utf8').replace(/^\uFEFF/, '');
  if (mime === 'docx') {
    try { plain = (await mammoth.extractRawText({ buffer: data })).value; }
    catch { throw new HttpError(422, 'unreadable', 'This Word file could not be opened.'); }
  }
  if (plain !== undefined) {
    plain = plain.trim();
    if (!plain) throw new HttpError(422, 'no_text', 'No readable text was found in this file.');
    if (plain.length > req.plan.max_chars) throw new HttpError(413, 'too_long', `This file has ${plain.length.toLocaleString('en')} characters. Your plan allows ${req.plan.max_chars.toLocaleString('en')}.`);
  }
  const kind = mime.startsWith('image/') ? 'image' : 'document';
  const r = await metered(req, kind, plain?.length ?? 0, () => plain === undefined
    ? translateFile({ data, mime, to, tone })
    : translate({ text: plain, from: 'auto', to, tone }).then((x) => ({ ...x, original: plain })));
  const id = remember(req, kind, r.detected, to, tone, r.original || name, r.text);
  res.json({ id, text: r.text, original: r.original, detected: r.detected, quota: quota(req) });
});
