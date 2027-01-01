// Fills the database with clearly fictional sample activity, for demonstrations. Safe to run once; refuses to run twice.
import { get, run, tx } from '../server/db.js';
import { hashPassword } from '../server/auth.js';
import { PHRASES } from '../public/js/phrases.js';
if (!process.env.DEMO_PASSWORD) { console.error('Set DEMO_PASSWORD in .env first (npm run setup does this).'); process.exit(1); }
if (get("SELECT 1 FROM users WHERE email = 'premium@example.com'")) { console.log('Demo data is already there.'); process.exit(0); }
const pass = await hashPassword(process.env.DEMO_PASSWORD), now = Date.now(), D = 864e5;
let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), pick = (a) => a[Math.floor(r() * a.length)];
const people = [['Free Demo', 'free@example.com', 'free'], ['Premium Demo', 'premium@example.com', 'premium'], ...['Amina Yusuf', 'Jonas Weber', 'Mei Tanaka', 'Lucía Ortega', 'Ravi Menon', 'Claire Dubois', 'Omar Haddad', 'Sofia Rossi', 'Tomasz Nowak', 'Grace Santos'].map((n, i) => [`${n} (sample)`, `sample${i + 1}@example.com`, i % 4 ? 'free' : 'premium'])];
tx(() => {
  people.forEach(([name, email, plan], i) => {
    const joined = now - (i < 2 ? 20 : 2 + r() * 40) * D;
    const id = run('INSERT INTO users (name, email, pass, plan, plan_until, created_at, last_seen) VALUES (?,?,?,?,?,?,?)', name, email, pass, plan, plan === 'premium' ? now + (10 + Math.floor(r() * 18)) * D : null, joined, now - r() * 3 * D).lastInsertRowid;
    if (plan === 'premium') run("INSERT INTO payments (ref, user_id, email, plan, amount_cents, status, last4, created_at) VALUES (?,?,?,'premium',900,'paid','4242',?)", `TEST-SAMPLE${i}`, id, email, now - 12 * D);
    const times = [];
    for (let d = 13; d >= 0; d--) for (let k = Math.floor(r() * (i < 2 ? 9 : 5)); k > 0; k--) times.push(Math.round(now - d * D - r() * 6 * 36e5));
    for (const at of times.sort((x, y) => x - y)) {
      const kind = pick(['text', 'text', 'text', 'text', 'grammar', 'rewrite', 'summarise', ...(plan === 'premium' ? ['document', 'image'] : [])]);
      if (at < joined) continue;
      run('INSERT INTO usage (user_id, kind, chars, tokens, ms, engine, created_at) VALUES (?,?,?,?,?,?,?)', id, kind, 20 + Math.floor(r() * 400), 90 + Math.floor(r() * 500), 600 + Math.floor(r() * 1400), 'sample', at);
      if (kind === 'text' && i < 2) { const p = pick(PHRASES), to = pick(['es', 'fr', 'ja', 'ar', 'de']); run("INSERT INTO translations (user_id, kind, source, target, tone, input, output, fav, created_at) VALUES (?,'text','en',?,'neutral',?,?,?,?)", id, to, p.text.en, p.text[to], plan === 'premium' && r() < .25 ? 1 : 0, at); }
    }
  });
  run("INSERT INTO messages (name, email, subject, body, priority, created_at) VALUES ('Mei Tanaka (sample)','sample3@example.com','Invoice for my records','Could you tell me where to find a receipt for my last payment?',1,?)", now - D);
  run("INSERT INTO messages (name, email, subject, body, created_at) VALUES ('Visitor (sample)','visitor@example.com','Please add Scots Gaelic','My grandmother would love it.',?)", now - 2 * D);
  run("INSERT INTO feedback (rating, body, created_at) VALUES (5,'The formal tone saved me before an interview. (sample)',?)", now - D);
});
console.log('Added 12 sample accounts. Log in as free@example.com or premium@example.com with DEMO_PASSWORD from .env.');
