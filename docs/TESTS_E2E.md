# Parcours e2e Playwright

Les cinq parcours de bout en bout valident les fonctions critiques de la
plateforme à travers les vrais écrans Next.js et la vraie API NestJS. Ils
tournent en série (`workers: 1`) car ils partagent la base locale et les
compteurs de limitation de débit.

## Parcours couverts

| #   | Fichier                                              | Ce qui est vérifié                                                                                                                                           |
| --- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | `e2e/01-inscription-profil-photo-moderation.spec.ts` | Inscription modèle, vérification de l'e-mail, création du profil, upload d'une photo guidée, approbation par un administrateur puis affichage « Approuvée ». |
| 2   | `e2e/02-session-connexion-refresh.spec.ts`           | Connexion, perte du cookie d'accès, rotation transparente par le cookie de rafraîchissement, déconnexion, reconnexion.                                       |
| 3   | `e2e/03-casting-candidature-statut.spec.ts`          | Agence vérifiée, casting soumis puis publié par l'admin, candidature d'un modèle, présélection par le recruteur et statut visible côté modèle.               |
| 4   | `e2e/04-paiement-abonnement.spec.ts`                 | Souscription Premium en mode `simulation`, confirmation du paiement, abonnement actif, webhook idempotent, résiliation.                                      |
| 5   | `e2e/05-export-suppression-compte.spec.ts`           | Export JSON des données personnelles, suppression définitive du compte et refus des anciens identifiants.                                                    |

Les données sont créées à chaque exécution (adresses uniques en
`@e2e.modelbenin.test`, castings et organisations horodatés). Aucun jeu de
données de démonstration n'est requis : le seed ne crée que l'administrateur.

## Prérequis locaux

```bash
docker compose up -d
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm exec playwright install chromium
```

Le `.env` du monorepo doit contenir au minimum :

- `DATABASE_URL`, `REDIS_URL`, les identifiants S3/MinIO et `DATA_ENCRYPTION_KEY` ;
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` ;
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` et `ADMIN_TOTP_SECRET`.

`ADMIN_TOTP_SECRET` doit être le secret base32 enrôlé par le seed : les parcours
1 et 3 ouvrent une session administrateur pour la modération et la publication
des castings. Le seed chiffre ce secret et active la 2FA du compte admin.

## Exécution

```bash
pnpm test:e2e                      # démarre l'API et le web si besoin
pnpm test:e2e e2e/03-casting-candidature-statut.spec.ts
E2E_NO_SERVER=1 pnpm test:e2e      # serveurs déjà lancés par pnpm dev
```

Variables utiles :

| Variable                                               | Défaut                                           | Rôle                                                |
| ------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------- |
| `E2E_BASE_URL`                                         | `http://localhost:3000`                          | URL du web.                                         |
| `E2E_API_URL`                                          | `NEXT_PUBLIC_API_URL` ou `http://localhost:3001` | URL de l'API utilisée par les helpers.              |
| `E2E_NO_SERVER`                                        | —                                                | Ne démarre pas les serveurs (développement manuel). |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_TOTP_SECRET` | valeurs du `.env`                                | Session administrateur des parcours 1 et 3.         |

Les rapports HTML et les traces sont écrits dans `playwright-report/` et
`test-results/` (ignorés par Git).

## Aides

- `e2e/helpers/api.ts` : inscription, vérification, connexion, profil, upload,
  organisation, casting et candidature par appels directs à l'API. Ces appels
  préparent le contexte ; les actions testées passent ensuite par l'interface.
- `e2e/helpers/ui.ts` : connexion, connexion administrateur avec code TOTP et
  inscription modèle via les écrans réels.
- `e2e/helpers/totp.ts` : génération RFC 6238 à partir du secret base32.
- `e2e/helpers/images.ts` : image PNG réelle générée avec `sharp` (une image
  d'un pixel est refusée par le pipeline de traitement).

Les sélecteurs privilégient les rôles et libellés accessibles (`getByRole`,
`getByText`) et les identifiants de champs stables (`#email`, `#coverMessage`).

## Intégration continue

Le job `e2e` de `.github/workflows/ci.yml` :

1. démarre PostgreSQL et Redis en services Docker, puis MinIO ;
2. restaure les dépendances, génère le client Prisma et compile
   `@modelbenin/shared` ;
3. génère des secrets de test, applique les migrations et exécute le seed ;
4. installe Chromium (`playwright install --with-deps chromium`) ;
5. lance `pnpm test:e2e` et publie le rapport en cas d'échec.

Le mode de facturation reste `simulation` : aucun paiement réel n'est déclenché.
Ne jamais exécuter ces parcours contre la production ou une base contenant des
données réelles.
