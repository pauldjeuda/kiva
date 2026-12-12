// Importe les contenus de l'application (brouillons éditoriaux) dans la base. Usage : npm run seed [-- --publish-demo]
import { loadConfig } from '../src/config.js';
import { openDb } from '../src/db.js';
import { ARTICLES } from '../../src/lib/content.js';
import { ALERTS, RESOURCES } from '../../src/lib/health.js';

const publish = process.argv.includes('--publish-demo');
const config = loadConfig();
const db = await openDb({ url: config.databaseUrl, dir: config.pgliteDir });
for (const a of ARTICLES) {
  await db.query(`INSERT INTO articles (id,title,cat,category,minutes,body,parcours,sensitive,sources,status,reviewer,reviewed_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT (id) DO NOTHING`,
    [a.id, a.title, a.cat, a.category, a.minutes, JSON.stringify({ summary: a.summary, frequent: a.frequent, consult: a.consult, tips: a.tips, ask: a.ask }), a.parcours ?? [], !!a.sensitive, a.sources ?? null,
     publish ? 'published' : 'draft', publish ? 'DÉMO — non relu' : null, publish ? new Date() : null]);
}
for (const r of RESOURCES) await db.query('INSERT INTO resources (id,kind,name,phone,zone,hours) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING', [r.id, r.kind, r.name, r.phone, r.zone, r.hours]);
for (const s of ALERTS) await db.query('INSERT INTO alert_signs (id,ctx,level,text,action) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING', [s.id, s.ctx, s.level, s.text, s.action]);
console.log(`Seed : ${ARTICLES.length} articles, ${RESOURCES.length} ressources, ${ALERTS.length} signes d'alerte.`);
await db.close();
