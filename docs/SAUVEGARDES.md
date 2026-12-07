# Sauvegardes et restauration

## Politique

| Élément     | Valeur                                                                    |
| ----------- | ------------------------------------------------------------------------- |
| Fréquence   | quotidienne, 02:00 UTC                                                    |
| Format      | `pg_dump` custom (compressé)                                              |
| Chiffrement | AES-256-CBC + PBKDF2, clé `BACKUP_ENCRYPTION_KEY`                         |
| Empreinte   | SHA-256 à côté de chaque archive                                          |
| Rétention   | 30 jours glissants (`BACKUP_RETENTION_DAYS`)                              |
| Stockage    | bucket objet privé, versionné, dans une région distincte de la base       |
| Accès       | compte de service dédié, lecture seule, clé de chiffrement dans le coffre |

Les archives sont nommées `modelbenin-<horodatage UTC>.dump.enc`. Aucun dump en
clair n'est écrit sur disque : le flux `pg_dump | openssl` ne crée que le
fichier chiffré.

## Mise en place

```bash
export DATABASE_URL='postgresql://…'
export BACKUP_ENCRYPTION_KEY='phrase secrète longue, stockée dans le coffre'
export BACKUP_DIR=/var/backups/modelbenin
./scripts/backup-postgres.sh
```

Planification (cron de l'hôte ou du runner) :

```cron
0 2 * * * cd /srv/modelbenin && ./scripts/backup-postgres.sh >> /var/log/modelbenin-backup.log 2>&1
```

Puis synchroniser `BACKUP_DIR` vers le stockage objet avec une règle de cycle de
vie alignée sur les 30 jours. Le job doit alerter en cas d'échec (code de sortie
non nul) : brancher la sortie du cron sur la même règle d'alerte que Sentry.

## Restauration

1. Créer une base vide dédiée (`modelbenin_restore`), jamais la production.
2. Lancer :

```bash
export RESTORE_DATABASE_URL='postgresql://…/modelbenin_restore'
export BACKUP_ENCRYPTION_KEY='…'
./scripts/restore-postgres.sh backups/modelbenin-20261207T020000Z.dump.enc
```

3. Contrôles post-restauration :

```sql
SELECT count(*) FROM "User";
SELECT count(*) FROM "ModelProfile";
SELECT count(*) FROM "Photo";
SELECT max("createdAt") FROM "AuditLog";
```

4. Comparer avec les compteurs de la base source au moment du dump, puis
   supprimer la base de vérification.

Le script vérifie l'empreinte SHA-256 avant déchiffrement, mesure la durée de
restauration et refuse une cible dont l'URL contient `prod` sans
`RESTORE_ALLOW_PRODUCTION=true`.

## Test de restauration

Le test est à rejouer à chaque changement majeur de schéma. Procédure :

1. Démarrer PostgreSQL 17 (Docker ou instance de test).
2. Appliquer les migrations et charger un jeu de données (`pnpm db:deploy`,
   `pnpm db:seed`).
3. Exécuter `scripts/backup-postgres.sh`.
4. Créer une base vide, restaurer avec `scripts/restore-postgres.sh`.
5. Vérifier les compteurs et la connexion de l'API à la base restaurée.

Résultat attendu : restauration réussie, compteurs identiques, durée mesurée et
consignée ci-dessous.

| Date       | Taille du dump | Durée de restauration | Compteurs vérifiés                                                              |
| ---------- | -------------- | --------------------- | ------------------------------------------------------------------------------- |
| 2026-12-07 | 100 Ko         | 1 s                   | `User` = 30, `ModelProfile` = 14, `Casting` = 5, `Photo` = 4, `Application` = 5 |

Dernier essai réel (2026-12-07) : dump et restauration exécutés avec le client
PostgreSQL 17 dans un conteneur, sur la base Docker locale alimentée par les
parcours e2e. L'empreinte SHA-256 a été validée avant déchiffrement, les
compteurs de la base restaurée sont identiques à ceux de la source et la
restauration a duré 1 seconde pour une archive de 100 Ko.

`pg_dump` et `pg_restore` ne comprennent pas le paramètre Prisma
`?schema=public` : les scripts retirent la chaîne de requête avant de transmettre
l'URL à libpq.
