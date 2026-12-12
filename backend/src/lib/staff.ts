import { Ctx, HttpError } from './core.js';
import { hashPassword, newId, normIdentifier } from './security.js';

export const ROLES = ['admin_tech', 'resp_editorial', 'editor', 'health_reviewer', 'support', 'data_officer', 'analyst'] as const;
export type Role = (typeof ROLES)[number];
/** Matrice de permissions de 8.2 (moindre privilège). Appliquée côté serveur à chaque requête (ADM-002). */
export const PERMS: Record<Role, string[]> = {
  admin_tech: ['params.activate', 'flags.write', 'retract.urgent', 'accounts.read', 'dashboards.read', 'audit.read', 'roles.manage'],
  resp_editorial: ['content.write', 'content.publish', 'content.retract', 'alerts.write', 'alerts.draft', 'params.propose', 'announce.write', 'reports.handle', 'dashboards.read'],
  editor: ['content.write', 'alerts.draft', 'reports.handle', 'dashboards.read'],
  health_reviewer: ['content.review', 'alerts.write', 'alerts.draft', 'alerts.review', 'params.propose', 'retract.request', 'reports.handle'],
  support: ['accounts.read', 'accounts.suspend', 'rights.handle', 'dashboards.read'],
  data_officer: ['accounts.read', 'rights.handle', 'audit.read', 'dashboards.read'],
  analyst: ['dashboards.read'],
};
export const can = (roles: string[], perm: string) => roles.some((r) => PERMS[r as Role]?.includes(perm));
export const need = (roles: string[], perm: string) => { if (!can(roles, perm)) throw new HttpError(403, 'Accès refusé.', 'forbidden'); };

export async function createStaff(ctx: Ctx, email: string, password: string, roles: Role[]) {
  const id = newId();
  await ctx.db.query('INSERT INTO staff (id, email, pwd_hash, roles) VALUES ($1,$2,$3,$4)', [id, normIdentifier(email), await hashPassword(password), roles]);
  return id;
}
