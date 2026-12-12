# KIVA — Backend

API Fastify + TypeScript + PostgreSQL, construite pour répondre au cahier de projet (Vol. 5, 6, 7, 8). Sans `DATABASE_URL`, elle tourne sur PGlite (Postgres embarqué) pour le développement et les tests.

```bash
npm install
npm run dev            # http://localhost:8080, base PGlite en mémoire
npm test               # 41 tests (auth, synchronisation, droits, contenus, back-office)
npm run seed -- --publish-demo   # importe les contenus de l'app (démo uniquement)
docker compose up      # API + PostgreSQL
```

## Architecture des données
- **Trois ensembles** (BDD-001) : *Identité* (comptes, appareils, sessions, consentements), *Santé* (entités synchronisées, clé = pseudonyme sans lien direct avec l'identité), *Éditorial/Opérations*.
- **Row-Level Security** sur l'ensemble Santé : le rôle `kiva_app` ne voit que les lignes de son pseudonyme ; il ne lit pas la table `accounts`.
- **Chiffrement** (BDD-002) : clé de données par utilisateur, enveloppée par la clé maître (`DATA_ENCRYPTION_KEY`, 64 hex). Supprimer la clé = effacement cryptographique.
- **Journal d'audit** chaîné par hachage, vérifiable (`/admin/v1/audit/verify`).

## API mobile (`/v1`, voir `/openapi.json`)
| Domaine | Routes |
|---|---|
| Auth | `auth/otp/request` (register/login/recover), `auth/register` (`noticeAccepted`), `auth/login`, `auth/otp/verify`, `auth/recover`, `auth/refresh` (rotation, réutilisation ⇒ famille révoquée), `auth/logout` |
| Compte | `me` (GET/PATCH/DELETE : suppression immédiate ou différée de 7 j), `me/deletion/cancel`, `me/devices`, `me/consents` (CS-01..CS-08, version de notice), `me/data/:category` |
| Export | `me/export/code` → `me/export` → `me/export/:id` → lien signé à usage unique valable 7 jours (`/v1/exports/:token`) |
| Synchronisation | `sync/push` (opérations idempotentes `opId`), `sync/pull?cursor=` ; règles de conflit par classe d'entité, tombstones, suppression gagnante ; nécessite CS-03 (notes : CS-04) |
| Catalogue | `catalog/manifest` (signé Ed25519), `catalog/key`, `items`, `resources`, `alerts`, `search` (ETag/304) |
| Retours | `content/:id/report`, `feedback`, `analytics` (événements et propriétés en liste blanche) |

## Back-office (`/admin/v1`)
Connexion mot de passe + TOTP obligatoire (enrôlement à la première connexion), sessions de 30 min, rôles : `editor`, `health_reviewer`, `resp_editorial`, `support`, `analyst`, `data_officer`, `admin_tech`. Règles imposées côté serveur : auteur ≠ relecteur, proposeur ≠ activateur, publication d'un contenu seulement après relecture santé, deux relecteurs pour un signe d'alerte, appel de test attesté pour un numéro d'urgence, paramètres de santé bornés avec double validation, interrupteurs `alert_signs`/`emergency_resources` non désactivables, annonces sans ciblage, statistiques masquées sous 10 personnes, support sans accès aux données de santé, retrait express.

## Variables d'environnement
`DATABASE_URL`, `DATA_ENCRYPTION_KEY` (obligatoire en production), `JWT_SECRET`, `NOTICE_VERSION`, `ADMIN_EMAIL` + `ADMIN_PASSWORD` (création du premier `admin_tech`), `MAIL_WEBHOOK_URL` (envoi des codes et notices), `CORS_ORIGINS`, `PORT`. Pour l'APK : variable de dépôt GitHub `API_URL`.

## Ce qui reste hors code (à décider/valider)
- Hébergeur de santé et validation juridique (HEB-001), clés dans un KMS en production.
- Fournisseur SMS/e-mail réel (le webhook est prêt, rien n'est envoyé sans lui).
- Chiffrement de bout en bout (modèle B) : prévu après le pilote.
- scrypt est utilisé pour les mots de passe (Argon2id à évaluer).
- Sauvegardes et test de restauration, test d'intrusion, relecture médicale de tous les contenus.
- Seule la base PGlite est testée automatiquement ; le chemin `pg` n'a pas été exécuté sur un vrai PostgreSQL.
