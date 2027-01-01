import express from 'express';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { logError } from './db.js';
import { HttpError, rateLimit } from './http.js';
import { loadUser, sameOrigin } from './auth.js';
import { router as pub } from './routes/public.js';
import { router as auth } from './routes/auth.js';
import { router as translate } from './routes/translate.js';
import { router as account } from './routes/account.js';
import { router as admin } from './routes/admin.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mod = (p) => join(root, 'node_modules', p);
export const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

app.use((_req, res, next) => {
  res.set({
    'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), microphone=(self)', 'Cross-Origin-Opener-Policy': 'same-origin',
  });
  if (process.env.NODE_ENV === 'production') res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});

const api = express.Router();
api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
api.use(rateLimit({ max: Number(process.env.RATE_GLOBAL) || 240, windowMs: 60_000, name: 'requests' }));
api.use(sameOrigin, loadUser);
api.use((req, res, next) => (req.path === '/translate-file' ? next() : express.json({ limit: '256kb' })(req, res, next)));
api.use(pub);
api.use(translate);
api.use('/auth', auth);
api.use('/account', account);
api.use('/admin', admin);
api.use(() => { throw new HttpError(404, 'not_found', 'Not found.'); });
app.use('/api', api);

const cached = { maxAge: process.env.NODE_ENV === 'production' ? '7d' : 0 };
app.use('/vendor/gsap', express.static(mod('gsap'), cached));
app.use('/vendor/lenis', express.static(mod('lenis/dist'), cached));
app.use('/fonts/archivo', express.static(mod('@fontsource-variable/archivo/files'), cached));
app.use('/fonts/newsreader', express.static(mod('@fontsource-variable/newsreader/files'), cached));
app.use(express.static(join(root, 'public'), { ...cached, index: false }));

// One shell for every page, with its own title and description for search engines and link previews.
const shell = readFileSync(join(root, 'public/index.html'), 'utf8');
const META = {
  '/': ['Dragoman: translation with a human ear', 'Translate text, documents and images between 78 languages. Choose the tone, listen to the result, save what matters.'],
  '/translator': ['Translator', 'Translate into 78 languages with automatic detection and five tones of voice.'],
  '/tools': ['Writing tools', 'Correct grammar, rewrite and summarise text in any language.'],
  '/files': ['Documents and images', 'Translate PDF, Word and text files, and the words inside images.'],
  '/phrases': ['Travel phrases', 'Essential travel phrases in nine languages, with audio.'],
  '/features': ['Features', 'Everything Dragoman does.'], '/pricing': ['Pricing', 'Free and Premium plans.'],
  '/about': ['About', 'Where the word dragoman comes from, and what we build.'], '/contact': ['Contact', 'Write to the Dragoman team.'],
  '/help': ['Help and FAQ', 'Answers to common questions.'], '/signup': ['Sign up', 'Create a free account.'], '/login': ['Log in', 'Log in to Dragoman.'],
  '/forgot': ['Forgot password', 'Reset your password.'], '/reset': ['New password', 'Choose a new password.'],
  '/privacy': ['Privacy Policy', 'What we store and what we do not.'], '/terms': ['Terms of Use', 'The rules for using Dragoman.'],
  '/portal': ['Your account', ''], '/admin': ['Administration', ''],
};
app.get('/{*path}', (req, res) => {
  const key = req.path === '/' ? '/' : `/${req.path.split('/')[1]}`;
  const known = META[key] && (req.path === key || ['/portal', '/admin'].includes(key));
  const [title, about] = known ? META[key] : ['Page not found', ''];
  res.status(known ? 200 : 404).set('Cache-Control', 'no-cache').type('html')
    .send(shell.replace('{{title}}', key === '/' ? title : `${title} | Dragoman`).replace('{{description}}', about));
});

app.use((err, req, res, _next) => {
  if (res.headersSent) return res.end();
  if (err.type === 'entity.too.large') err = new HttpError(413, 'too_large', req.path.endsWith('translate-file') ? 'Files can be up to 8 MB.' : 'This request is too large.');
  else if (err.status >= 400 && err.status < 500 && !err.expected) err = new HttpError(err.status, 'invalid', 'The request could not be read.');
  if (!err.expected) { logError(`${req.method} ${req.path}`, err); err = new HttpError(500, 'server', 'Something went wrong on our side. Please try again.'); }
  res.status(err.status).json({ error: { code: err.code, message: err.message, ...err.extra } });
});
