import { app } from './app.js';
import { get, run, logError } from './db.js';
import { hashPassword } from './auth.js';
import { configured, model } from './gemini.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (ADMIN_EMAIL && ADMIN_PASSWORD && !get("SELECT 1 FROM users WHERE role = 'admin'")) {
  run("INSERT INTO users (name, email, pass, role, created_at) VALUES ('Administrator', ?, ?, 'admin', ?)", ADMIN_EMAIL.toLowerCase(), await hashPassword(ADMIN_PASSWORD), Date.now());
  console.log(`Administrator created: ${ADMIN_EMAIL}`);
}
process.on('unhandledRejection', (e) => logError('process', e));

const port = Number(process.env.PORT) || 3000;
app.listen(port, (e) => {
  if (e) { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is already in use. Change PORT in .env.` : e.message); process.exit(1); }
  console.log(`Dragoman is running at http://localhost:${port}`);
  console.log(configured() ? `Gemini connected (${model()})` : 'No GEMINI_API_KEY in .env: only the built-in phrasebook can translate.');
});
