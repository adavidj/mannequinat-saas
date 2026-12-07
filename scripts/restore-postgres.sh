#!/usr/bin/env bash
# Restauration vérifiée d'une sauvegarde chiffrée.
#
# Usage : RESTORE_DATABASE_URL=... BACKUP_ENCRYPTION_KEY=... \
#           ./scripts/restore-postgres.sh backups/modelbenin-XXXX.dump.enc
#
# La cible doit être une base vide dédiée : le script refuse de restaurer dans
# la base de production (`RESTORE_ALLOW_PRODUCTION=true` pour forcer).
set -euo pipefail

ARCHIVE="${1:?Indiquer le fichier .dump.enc à restaurer}"
: "${RESTORE_DATABASE_URL:?RESTORE_DATABASE_URL est obligatoire}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY est obligatoire}"

if [[ "$RESTORE_DATABASE_URL" == *"prod"* && "${RESTORE_ALLOW_PRODUCTION:-false}" != "true" ]]; then
  echo "Refus : la cible ressemble à la production. Utiliser une base de vérification." >&2
  exit 1
fi

# Les paramètres Prisma (`?schema=public`) ne sont pas compris par libpq.
PG_URL="${RESTORE_DATABASE_URL%%\?*}"

if [[ -f "${ARCHIVE}.sha256" ]]; then
  echo "[$(date -u +%FT%TZ)] vérification de l'empreinte…"
  (cd "$(dirname "$ARCHIVE")" && sha256sum -c "$(basename "${ARCHIVE}").sha256")
fi

START=$(date +%s)
echo "[$(date -u +%FT%TZ)] déchiffrement et restauration…"
openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in "$ARCHIVE" \
  | pg_restore --dbname="$PG_URL" --no-owner --no-privileges --clean --if-exists
END=$(date +%s)

echo "[$(date -u +%FT%TZ)] restauration terminée en $((END - START)) s."
echo "Vérifier ensuite : SELECT count(*) FROM \"User\"; SELECT count(*) FROM \"ModelProfile\";"
