# KIVA API

API REST (Fastify + TypeScript, PostgreSQL) de l'application KIVA : comptes, sessions/appareils, sauvegarde chiffrée avec détection de conflit, contenus éditoriaux relus, ressources d'urgence, signalements, mesures anonymes et back-office.

```bash
cd backend && npm ci
npm run dev            # base PGlite en mémoire (sans Postgres), codes OTP renvoyés dans la réponse (devCode)
npm test               # 10 tests d'intégration
PGLITE_DIR=./.data npm run seed -- --publish-demo   # importe les contenus de l'app
```

Production : `docker compose up` avec `JWT_SECRET`, `DATA_ENCRYPTION_KEY` (64 hex), `DATABASE_URL`, `ADMIN_EMAIL`/`ADMIN_PASSWORD` (premier administrateur), `MAIL_WEBHOOK_URL` (passerelle e-mail/SMS : POST `{to, kind, purpose, message}`), `CORS_ORIGINS`.

## Endpoints (`/v1`)
| Domaine | Routes |
|---|---|
| Auth | `POST /auth/request-code` · `/auth/signup` · `/auth/login` · `/auth/recover` · `/auth/refresh` (rotation) · `/auth/logout` |
| Compte | `GET/PATCH/DELETE /me` · `GET /me/export` · `GET /me/devices` · `DELETE /me/devices/:id` |
| Sauvegarde | `GET/PUT/DELETE /sync` (version optimiste, `409` = conflit E-19, `force:true` = garder ce téléphone) |
| Contenus | `GET /content/manifest|articles|articles/:id|resources|alerts` (publiés seulement) |
| Retours | `POST /reports` · `/feedback` · `/analytics` (liste blanche, anonyme) |
| Back-office | `/admin/articles` (+ `/transition`), `/admin/resources` (+ `/verify`), `/admin/alerts`, `/admin/reports`, `/admin/stats`, `/admin/users/:id/role`, `/admin/audit` |

## Règles de sécurité et de santé appliquées côté serveur
- Pas de compte pour les moins de 18 ans. Réponses identiques que le compte existe ou non (pas d'énumération). Codes à usage unique, 5 essais, 10 min, 5 demandes/heure.
- Mots de passe scrypt ; jetons d'accès 15 min + jeton de rafraîchissement tournant ; récupération de mot de passe = révocation de toutes les sessions.
- Sauvegarde chiffrée au repos (AES-256-GCM, `DATA_ENCRYPTION_KEY`) ; le retrait du consentement la supprime. Suppression de compte = effacement immédiat. Le chiffrement de bout en bout (clé détenue par l'utilisatrice) reste à décider.
- Un article ne peut être publié sans relecteur nommé ; le modifier le renvoie en relecture. Les numéros d'urgence ont une date de vérification, remise à zéro à chaque modification.
