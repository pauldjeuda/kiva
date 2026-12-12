import { canonical, sha256, signJson } from './security.js';
import { Ctx } from './core.js';

export interface PublicArticle { id: string; title: string; cat: string; category: string; minutes: number; summary: string; frequent: string; consult: string; tips: string[]; ask: string[]; parcours: string[]; sensitive: boolean; reviewed: true; reviewer: string | null; sources: string | null; version: number; updatedAt: string }
type Row = Record<string, unknown>;
export const articleOut = (r: Row): PublicArticle => ({ id: r.id as string, title: r.title as string, cat: r.cat as string, category: r.category as string, minutes: r.minutes as number, ...(r.body as object as { summary: string; frequent: string; consult: string; tips: string[]; ask: string[] }), parcours: r.parcours as string[], sensitive: !!r.sensitive, reviewed: true, reviewer: r.reviewed_at ? `Relecture santé du ${new Date(r.reviewed_at as string).toISOString().slice(0, 10)}` : null, sources: (r.sources as string) ?? null, version: r.version as number, updatedAt: new Date(r.updated_at as string).toISOString() });

export const liveArticles = (ctx: Ctx) => ctx.db.query("SELECT c.*, s.email AS reviewer_name FROM contents c LEFT JOIN staff s ON s.id = c.reviewer_id WHERE c.status = 'published' ORDER BY c.title");
export const liveResources = (ctx: Ctx) => ctx.db.query("SELECT id, kind, name, phone, zone, hours, verified_at::text AS verified FROM resources WHERE status = 'published' AND active ORDER BY kind, name");
export const liveAlerts = (ctx: Ctx) => ctx.db.query("SELECT id, ctx, level, text, action FROM alert_rules WHERE status = 'published' AND active ORDER BY ctx, level, id");

/** Construit, signe et enregistre un nouveau manifeste (CMS-004). Appelé à chaque publication, retrait ou changement de configuration. */
export async function rebuildManifest(ctx: Ctx) {
  const [arts, res, alerts, flags, cfg, params, news] = await Promise.all([
    liveArticles(ctx), liveResources(ctx), liveAlerts(ctx),
    ctx.db.query<{ key: string; enabled: boolean }>('SELECT key, enabled FROM feature_flags ORDER BY key'),
    ctx.db.query<{ key: string; value: unknown }>("SELECT key, value FROM app_config ORDER BY key"),
    ctx.db.query<{ key: string; value: unknown }>("SELECT key, value FROM health_params WHERE status = 'active' ORDER BY key"),
    ctx.db.query<{ id: string; title: string; body: string }>('SELECT id, title, body FROM announcements WHERE active ORDER BY created_at DESC LIMIT 5'),
  ]);
  const hash = (v: unknown) => sha256(canonical(v)).slice(0, 16);
  const body = {
    items: arts.map((a) => ({ id: a.id as string, type: 'article', version: a.version as number, hash: hash(articleOut(a)), priority: 3 })),
    // signes d'alerte et ressources : toujours préchargés, jamais retirés du cache (SYN-009)
    pinned: { alerts: { hash: hash(alerts), count: alerts.length }, resources: { hash: hash(res), count: res.length } },
    config: { minAppVersion: (cfg.find((c) => c.key === 'min_app_version')?.value as string) ?? '0.0.0', flags: Object.fromEntries(flags.map((f) => [f.key, f.enabled])), params: Object.fromEntries(params.map((p) => [p.key, p.value])), announcements: news },
    generatedAt: new Date().toISOString(),
  };
  const version = hash({ ...body, generatedAt: undefined });
  const prev = (await ctx.db.query<{ version: string }>('SELECT version FROM manifests ORDER BY seq DESC LIMIT 1'))[0];
  if (prev?.version === version) return version;
  const full = { version, ...body };
  await ctx.db.query('INSERT INTO manifests (version, body, signature) VALUES ($1,$2,$3)', [version, JSON.stringify(full), signJson(canonical(full), ctx.config.signingSeed)]);
  return version;
}
export async function currentManifest(ctx: Ctx) {
  let m = (await ctx.db.query<{ body: unknown; signature: string; version: string }>('SELECT body, signature, version FROM manifests ORDER BY seq DESC LIMIT 1'))[0];
  if (!m) { await rebuildManifest(ctx); m = (await ctx.db.query<{ body: unknown; signature: string; version: string }>('SELECT body, signature, version FROM manifests ORDER BY seq DESC LIMIT 1'))[0]; }
  return m;
}
/** Publie les contenus approuvés dont la date de programmation est atteinte. */
export async function publishDue(ctx: Ctx) {
  const r = await ctx.db.query("UPDATE contents SET status = 'published', published_at = now(), updated_at = now() WHERE status = 'approved' AND publish_at IS NOT NULL AND publish_at <= now() RETURNING id");
  if (r.length) await rebuildManifest(ctx);
  return r.length;
}
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const SYN: Record<string, string[]> = { regles: ['menstruation', 'periode'], menstruation: ['regles'], grossesse: ['enceinte'], enceinte: ['grossesse'], bebe: ['nourrisson'], allaitement: ['lactation'], douleur: ['mal'], ovulation: ['fertile', 'fertilite'] };
const lev1 = (a: string, b: string) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return d + (a.length - i) + (b.length - j) <= 1; };
/** Recherche tolérante aux accents, fautes et synonymes validés ; aucune requête n'est conservée (SRC-003). */
export function searchArticles(items: PublicArticle[], q: string) {
  const terms = norm(q).split(/[^a-z0-9]+/).filter((t) => t.length > 1); if (!terms.length) return [];
  return items.map((a) => {
    const words = norm(`${a.title} ${a.summary} ${a.category}`).split(/[^a-z0-9]+/); const title = norm(a.title);
    let score = 0;
    for (const t of terms) { const alts = [t, ...(SYN[t] ?? [])]; for (const x of alts) { if (title.includes(x)) score += 3; else if (words.includes(x)) score += 1.5; else if (x.length >= 5 && words.some((w) => lev1(w, x))) score += 1; } }
    return { a, score };
  }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score).slice(0, 20).map((x) => ({ id: x.a.id, title: x.a.title, category: x.a.category, summary: x.a.summary, score: x.score }));
}
