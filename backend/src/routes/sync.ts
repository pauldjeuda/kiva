import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { getUserKey, hasConsent, HttpError, type Ctx } from '../lib/core.js';
import { authenticateUser } from '../lib/auth.js';
import { open, seal, sha256 } from '../lib/security.js';

/**
 * Synchronisation par journal d'opérations (cahier 5.3) :
 * - les opérations sont idempotentes (opId) ; l'ordre repose sur un numéro de séquence du serveur, jamais sur l'horloge de l'appareil ;
 * - suppression = pierre tombale ; une suppression l'emporte sur une modification concurrente (SYN-005) ;
 * - les conflits suivent les règles de 5.3.4 selon la classe de l'entité.
 */
type Class = 'struct' | 'text' | 'daily' | 'lww';
export const ENTITY_CLASS: Record<string, Class> = {
  pregnancy: 'struct', parcours: 'struct',                       // aucune fusion automatique → écran E-19
  note: 'text', preg_journal: 'text',                             // notes libres → copie de conflit
  daily: 'daily',                                                  // fusion champ par champ
  period_day: 'lww', cycle_settings: 'lww', settings: 'lww', rdv: 'lww', question: 'lww', measure: 'lww', checklist: 'lww', fav: 'lww', birth_plan: 'lww', shopping: 'lww', cpn: 'lww', memory_note: 'text',
};
const NEEDS_NOTES_CONSENT = new Set(['note', 'preg_journal', 'measure', 'memory_note']); // CS-04
const opSchema = z.object({
  opId: z.string().min(8).max(64), type: z.string().refine((t) => t in ENTITY_CLASS, 'Type inconnu.'), id: z.string().min(1).max(80).regex(/^[\w:.~-]+$/),
  op: z.enum(['upsert', 'delete']), baseVersion: z.number().int().min(0).default(0), data: z.record(z.string(), z.unknown()).optional(),
});

export async function syncRoutes(app: FastifyInstance, ctx: Ctx) {
  const pre = { preHandler: async (req: Parameters<typeof authenticateUser>[1]) => { req.user = await authenticateUser(ctx, req); } };
  const aad = (p: string, t: string, id: string) => `${p}:${t}:${id}`;

  app.post('/sync/push', { ...pre, bodyLimit: 2 * 1024 * 1024 }, async (req) => {
    const u = req.user!;
    const b = z.object({ ops: z.array(opSchema).min(1).max(200) }).parse(req.body);
    if (!(await hasConsent(ctx, u.accountId, 'CS-03'))) throw new HttpError(403, 'La synchronisation est désactivée dans vos consentements.', 'sync_disabled');
    const notesOk = await hasConsent(ctx, u.accountId, 'CS-04');
    const dek = await getUserKey(ctx, u.accountId); if (!dek) throw new HttpError(403, 'Compte indisponible.', 'forbidden');

    const results = await ctx.db.asUser(u.pseudoId, async (q) => {
      await q('SELECT pg_advisory_xact_lock(hashtext($1))', [u.pseudoId]);
      const out: Record<string, unknown>[] = [];
      for (const op of b.ops) {
        const dup = (await q<{ result: string }>('SELECT result FROM sync_ops WHERE pseudo_id = $1 AND op_id = $2', [u.pseudoId, op.opId]))[0];
        if (dup) { out.push({ ...JSON.parse(dup.result), duplicate: true }); continue; }
        const finish = async (r: Record<string, unknown>) => { await q('INSERT INTO sync_ops (pseudo_id, op_id, seq, result) VALUES ($1,$2,$3,$4)', [u.pseudoId, op.opId, Number(r.seq ?? 0), JSON.stringify(r)]); out.push(r); };
        if (NEEDS_NOTES_CONSENT.has(op.type) && !notesOk) { out.push({ opId: op.opId, status: 'rejected', reason: 'consent_required' }); continue; } // non mémorisé : réessayable après consentement
        const cls = ENTITY_CLASS[op.type];
        const cur = (await q<{ version: number; deleted_at: string | null; data_enc: string | null }>('SELECT version, deleted_at, data_enc FROM sync_entities WHERE pseudo_id = $1 AND etype = $2 AND eid = $3 FOR UPDATE', [u.pseudoId, op.type, op.id]))[0];
        const seq = Number((await q<{ n: string }>("SELECT nextval('sync_seq')::text AS n"))[0].n);
        const write = async (eid: string, version: number, data: unknown, deleted: boolean, deviceId: string | null) => {
          const enc = deleted ? null : seal(JSON.stringify(data), dek, aad(u.pseudoId, op.type, eid));
          await q(`INSERT INTO sync_entities (pseudo_id, etype, eid, version, seq, deleted_at, data_enc, device_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            ON CONFLICT (pseudo_id, etype, eid) DO UPDATE SET version = $4, seq = $5, deleted_at = $6, data_enc = $7, device_id = $8, updated_at = now()`, [u.pseudoId, op.type, eid, version, seq, deleted ? new Date() : null, enc, deviceId]);
        };
        if (op.op === 'delete') { await write(op.id, (cur?.version ?? 0) + 1, null, true, u.deviceId); await finish({ opId: op.opId, status: 'applied', version: (cur?.version ?? 0) + 1, seq }); continue; }
        if (!op.data) { out.push({ opId: op.opId, status: 'rejected', reason: 'data_required' }); continue; }
        if (cur?.deleted_at && op.baseVersion < cur.version) { await finish({ opId: op.opId, status: 'ignored', reason: 'deleted_wins', version: cur.version, seq }); continue; }
        const stale = !!cur && op.baseVersion !== cur.version; // un élément supprimé peut être recréé par un appareil qui connaît la suppression (baseVersion = version de la pierre tombale)
        if (!stale) { const v = (cur?.version ?? 0) + 1; await write(op.id, v, op.data, false, u.deviceId); await finish({ opId: op.opId, status: 'applied', version: v, seq }); continue; }
        const server = JSON.parse(open(cur!.data_enc!, dek, aad(u.pseudoId, op.type, op.id)).toString('utf8')) as Record<string, unknown>;
        if (cls === 'struct') { await finish({ opId: op.opId, status: 'conflict', version: cur!.version, seq, server }); continue; }       // jamais d'écrasement silencieux (SYN-004)
        if (cls === 'text') { const copyId = `${op.id}~${sha256(op.opId).slice(0, 6)}`; await write(copyId, 1, op.data, false, null); await finish({ opId: op.opId, status: 'conflict_copy', copyId, version: cur!.version, seq }); continue; }
        if (cls === 'daily') {
          const prev = Array.isArray(server._prev) ? (server._prev as unknown[]) : [];
          const { _prev: _drop, ...serverFields } = server; void _drop;
          const merged = { ...serverFields, ...op.data, _prev: [...prev, serverFields].slice(-3) };
          await write(op.id, cur!.version + 1, merged, false, null); await finish({ opId: op.opId, status: 'merged', version: cur!.version + 1, seq }); continue; // device_id nul : la fusion revient à tous les appareils
        }
        await write(op.id, cur!.version + 1, op.data, false, u.deviceId); await finish({ opId: op.opId, status: 'applied', version: cur!.version + 1, seq }); // lww : la dernière reçue l'emporte
      }
      return out;
    });
    return { results };
  });

  app.get('/sync/pull', pre, async (req) => {
    const u = req.user!;
    const q = z.object({ cursor: z.coerce.number().int().min(0).default(0), limit: z.coerce.number().int().min(1).max(500).default(200), all: z.enum(['1', '0']).default('0') }).parse(req.query);
    if (!(await hasConsent(ctx, u.accountId, 'CS-03'))) throw new HttpError(403, 'La synchronisation est désactivée dans vos consentements.', 'sync_disabled');
    const dek = await getUserKey(ctx, u.accountId); if (!dek) throw new HttpError(403, 'Compte indisponible.', 'forbidden');
    const rows = await ctx.db.asUser(u.pseudoId, (x) => x<{ etype: string; eid: string; version: number; seq: string; deleted_at: string | null; data_enc: string | null; device_id: string | null }>(
      'SELECT etype, eid, version, seq::text, deleted_at, data_enc, device_id FROM sync_entities WHERE seq > $1 AND ($3 = \'1\' OR device_id IS DISTINCT FROM $4) ORDER BY seq LIMIT $2', [q.cursor, q.limit + 1, q.all, u.deviceId]));
    const page = rows.slice(0, q.limit);
    const last = (await ctx.db.asUser(u.pseudoId, (x) => x<{ m: string | null }>('SELECT max(seq)::text AS m FROM sync_entities')))[0]?.m;
    const changes = page.map((r) => ({ type: r.etype, id: r.eid, version: r.version, seq: Number(r.seq), deleted: !!r.deleted_at, data: r.data_enc ? JSON.parse(open(r.data_enc, dek, aad(u.pseudoId, r.etype, r.eid)).toString('utf8')) : null }));
    const hasMore = rows.length > q.limit;
    // si tout a été lu, le curseur avance jusqu'à la dernière séquence (y compris les changements de cet appareil, ignorés)
    return { changes, cursor: hasMore || !last ? (changes.at(-1)?.seq ?? q.cursor) : Math.max(Number(last), q.cursor), hasMore };
  });
}
