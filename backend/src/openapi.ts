/** Description OpenAPI minimale de l'API publique v1 (API-001). Maintenue avec le code ; vérifiée par un test (chaque route publique y figure). */
export const PUBLIC_PATHS: Record<string, string[]> = {
  '/v1/auth/otp/request': ['post'], '/v1/auth/otp/verify': ['post'], '/v1/auth/register': ['post'], '/v1/auth/login': ['post'], '/v1/auth/refresh': ['post'], '/v1/auth/logout': ['post'], '/v1/auth/recover': ['post'],
  '/v1/me': ['get', 'patch', 'delete'], '/v1/me/consents': ['get', 'put'], '/v1/me/devices': ['get'], '/v1/me/devices/{id}': ['delete'],
  '/v1/me/export/code': ['post'], '/v1/me/export': ['post'], '/v1/me/export/{id}': ['get', 'delete'], '/v1/exports/{token}': ['get'], '/v1/me/deletion/cancel': ['post'], '/v1/me/data/{category}': ['delete'],
  '/v1/sync/push': ['post'], '/v1/sync/pull': ['get'],
  '/v1/catalog/manifest': ['get'], '/v1/catalog/key': ['get'], '/v1/catalog/items': ['get'], '/v1/catalog/items/{id}': ['get'], '/v1/catalog/resources': ['get'], '/v1/catalog/alerts': ['get'], '/v1/catalog/search': ['get'],
  '/v1/content/{id}/report': ['post'], '/v1/feedback': ['post'], '/v1/analytics': ['post'],
};
export const openapi = () => ({
  openapi: '3.0.3', info: { title: 'KIVA API', version: '1.0.0', description: 'API publique v1. Erreurs : { error, message } sans donnée personnelle.' },
  components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: Object.fromEntries(Object.entries(PUBLIC_PATHS).map(([p, ms]) => [p, Object.fromEntries(ms.map((m) => [m, { responses: { '200': { description: 'OK' }, '4XX': { description: 'Erreur' } }, ...(p.startsWith('/v1/me') || p.startsWith('/v1/sync') || p === '/v1/auth/logout' ? { security: [{ bearer: [] }] } : {}) }]))])),
});
