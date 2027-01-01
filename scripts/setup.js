// Creates .env with random secrets. Never overwrites an existing file.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
if (existsSync('.env')) { console.log('.env already exists; nothing changed.'); process.exit(0); }
const secret = (n) => randomBytes(n).toString('base64url');
writeFileSync('.env', readFileSync('.env.example', 'utf8')
  .replace('# Copy to .env, or run `npm run setup`, which creates .env with random secrets.\n', '')
  .replace('APP_SECRET=', `APP_SECRET=${secret(32)}`)
  .replace('ADMIN_PASSWORD=', `ADMIN_PASSWORD=${secret(12)}`)
  .replace('DEMO_PASSWORD=', `DEMO_PASSWORD=${secret(9)}`), { mode: 0o600 });
console.log('Created .env. Add your GEMINI_API_KEY to it, then run: npm start');
