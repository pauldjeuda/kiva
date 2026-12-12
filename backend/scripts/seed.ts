// Importe les contenus de l'application comme BROUILLONS éditoriaux (cahier D-11 : rien n'est publié sans relecture).
// Usage : npm run seed [-- --publish-demo]   (--publish-demo : publication de démonstration, JAMAIS en production)
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';
import { ConsoleMailer } from '../src/lib/mailer.js';
import { rebuildManifest } from '../src/lib/catalog.js';
import { ARTICLES } from '../../src/lib/content.js';
import { ALERTS, RESOURCES } from '../../src/lib/health.js';

const demo = process.argv.includes('--publish-demo');
if (demo && process.env.NODE_ENV === 'production') { console.error('--publish-demo est interdit en production.'); process.exit(1); }
const config = loadConfig();
const db = await openDb({ url: config.databaseUrl, dir: config.pgliteDir });
for (const a of ARTICLES) {
  await db.query(`INSERT INTO contents (id,title,cat,category,minutes,body,parcours,sensitive,sources,status,reviewer_id,reviewed_at,published_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12) ON CONFLICT (id) DO NOTHING`,
    [a.id, a.title, a.cat, a.category, a.minutes, JSON.stringify({ summary: a.summary, frequent: a.frequent, consult: a.consult, tips: a.tips, ask: a.ask }), a.parcours ?? [], !!a.sensitive, a.sources ?? null,
     demo ? 'published' : 'draft', demo ? 'DÉMO — non relu' : null, demo ? new Date() : null]);
}
for (const r of RESOURCES) await db.query(`INSERT INTO resources (id,kind,name,phone,zone,hours,status,verified_at,verified_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING`,
  [r.id, r.kind, r.name, r.phone, r.zone, r.hours, demo ? 'published' : 'draft', demo ? new Date().toISOString().slice(0, 10) : null, demo ? 'DÉMO — non vérifié' : null]);
for (const s of ALERTS) await db.query(`INSERT INTO alert_rules (id,ctx,level,text,action,status,reviews,published_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (id) DO NOTHING`,
  [s.id, s.ctx, s.level, s.text, s.action, demo ? 'published' : 'draft', demo ? ['DÉMO-1', 'DÉMO-2'] : [], demo ? new Date() : null]);
await rebuildManifest({ config, db, mailer: new ConsoleMailer() });
console.log(`Seed : ${ARTICLES.length} articles, ${RESOURCES.length} ressources, ${ALERTS.length} signes d'alerte (${demo ? 'publiés en DÉMO' : 'brouillons, à relire'}).`);
await db.close();
