import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { ConsoleMailer, WebhookMailer } from './lib/mailer.js';
import { hashPassword, identifierKind, newId, normIdentifier } from './lib/security.js';

const config = loadConfig();
const db = await openDb({ url: config.databaseUrl, dir: config.pgliteDir });
if (config.adminEmail && config.adminPassword) {
  const id = normIdentifier(config.adminEmail);
  if (identifierKind(id) === 'email' && !(await db.query('SELECT 1 FROM users WHERE identifier = $1', [id])).length)
    await db.query("INSERT INTO users (id, identifier, kind, password_hash, role, age_band) VALUES ($1,$2,'email',$3,'admin','adult')", [newId(), id, await hashPassword(config.adminPassword)]);
}
const app = await buildApp({ config, db, mailer: process.env.MAIL_WEBHOOK_URL ? new WebhookMailer(process.env.MAIL_WEBHOOK_URL, process.env.MAIL_WEBHOOK_TOKEN) : new ConsoleMailer() });
await app.listen({ port: config.port, host: '0.0.0.0' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await app.close(); await db.close(); process.exit(0); });
