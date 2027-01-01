# Dragoman

An AI translation product built on the Google Gemini API: a public site, a translator with extra tools, a user portal and an admin portal. Node, Express and SQLite on the server; plain JavaScript modules in the browser, with no build step.

A *dragoman* was an interpreter between languages and courts. The word itself was borrowed from language to language.

## Run it

Needs Node 22.13 or newer.

```
npm install
npm run setup        # creates .env with random secrets and an admin password
# put your free key from https://aistudio.google.com/apikey in .env as GEMINI_API_KEY
npm start            # http://localhost:3000
npm run demo-data    # optional: fictional accounts and activity
npm test
```

The administrator signs in with `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`. Demo accounts are `free@example.com` and `premium@example.com`, with `DEMO_PASSWORD`.

Without a Gemini key the site runs, but only the built-in travel phrases can be translated. It says so instead of inventing results.

## What is where

| Path | Purpose |
| --- | --- |
| `server/gemini.js` | The only file that talks to Gemini. The key is read from the environment and sent in a header. |
| `server/routes/translate.js` | Limits, validation, text, files, grammar, rewriting and summaries |
| `server/auth.js` | Passwords (scrypt), sessions, roles, origin check |
| `server/db.js`, `server/seed.js` | SQLite schema and first-run content |
| `server/routes/admin.js` | Admin API |
| `public/js/pages/` | One module per group of pages |
| `public/js/i18n.js` | Interface text in English, Spanish, French, Arabic, Hindi and Chinese |
| `public/img/` | Original renders, made for this project |

## Security notes

- The Gemini key never reaches the browser, the error log or Git. `.env` and `data/` are ignored.
- Uploads are checked by content, limited to 8 MB and never written to disk.
- Requests are counted before Gemini is called and given back if it fails, so limits hold under parallel requests. A site-wide daily cap protects the free quota.
- Administrators see usage counts, not what people translate.
- Payments are simulated. Only published test card numbers are accepted, and only the last four digits are stored.

## Before a real launch

- Connect an email service in `server/routes/auth.js`. Password reset links are printed in the server console for now.
- Set `NODE_ENV=production`, `PUBLIC_URL`, HTTPS, and `TRUST_PROXY=1` if there is a proxy in front.
- Google may use content sent through the free tier to improve its products. Use a paid key for real visitors, and have the legal pages reviewed.
- Rate limits live in memory, so run one server process or move them to a shared store.

## Licences

Archivo and Newsreader (SIL Open Font License), GSAP (standard no-charge licence), Lenis (MIT).
