import { buildApp } from './app.js';
import { loadConfig } from './config.js';
import { openDb } from './db.js';
import { ConsoleMailer, WebhookMailer } from './lib/mailer.js';
import { createStaff } from './lib/staff.js';
import { runRetention } from './lib/jobs.js';
import { publishDue } from './lib/catalog.js';
import { normIdentifier } from './lib/security.js';

const config = loadConfig();
const db = await openDb({ url: config.databaseUrl, dir: config.pgliteDir });
const mailer = process.env.MAIL_WEBHOOK_URL ? new WebhookMailer(process.env.MAIL_WEBHOOK_URL, process.env.MAIL_WEBHOOK_TOKEN) : new ConsoleMailer();
const ctx = { config, db, mailer };
// premier administrateur technique ; le second facteur est enrôlé à la première connexion
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && !(await db.query('SELECT 1 FROM staff WHERE email = $1', [normIdentifier(process.env.ADMIN_EMAIL)])).length) await createStaff(ctx, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD, ['admin_tech']);
const app = await buildApp(ctx);
await app.listen({ port: config.port, host: '0.0.0.0' });
const tick = () => { runRetention(ctx).then(() => publishDue(ctx)).catch((e) => app.log.error({ err: { name: (e as Error).name } }, 'tâche périodique')); };
const timer = setInterval(tick, 60 * 60 * 1000); setTimeout(tick, 5000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { clearInterval(timer); await app.close(); await db.close(); process.exit(0); });
