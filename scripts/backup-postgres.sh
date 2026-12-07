#!/usr/bin/env bash
# Sauvegarde quotidienne chiffrée de PostgreSQL.
#
# Variables :
#   DATABASE_URL            connexion source (obligatoire)
#   BACKUP_DIR              dossier de destination (défaut : ./backups)
#   BACKUP_ENCRYPTION_KEY   phrase secrète de chiffrement (obligatoire)
#   BACKUP_RETENTION_DAYS   rétention en jours (défaut : 30)
#
# Le dump est au format custom (compressé), chiffré en AES-256 avec OpenSSL,
# puis accompagné d'une empreinte SHA-256. Aucun fichier en clair n'est conservé.
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL est obligatoire}"
: "${BACKUP_ENCRYPTION_KEY:?BACKUP_ENCRYPTION_KEY est obligatoire}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-30}"
# Prisma accepte `?schema=public`, que libpq (pg_dump) refuse. On ne transmet
# que l'URL de connexion au serveur.
PG_URL="${DATABASE_URL%%\?*}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE="${BACKUP_DIR}/modelbenin-${STAMP}.dump"

umask 077
mkdir -p "$BACKUP_DIR"

echo "[$(date -u +%FT%TZ)] dump de la base…"
pg_dump --dbname="$PG_URL" --format=custom --no-owner --no-privileges \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_KEY \
      -out "${BASE}.enc"

sha256sum "${BASE}.enc" > "${BASE}.enc.sha256"

echo "[$(date -u +%FT%TZ)] sauvegarde écrite : ${BASE}.enc ($(du -h "${BASE}.enc" | cut -f1))"

# Rétention : suppression des sauvegardes plus anciennes que N jours.
find "$BACKUP_DIR" -name 'modelbenin-*.dump.enc*' -type f -mtime "+${BACKUP_RETENTION_DAYS}" -delete
echo "[$(date -u +%FT%TZ)] rétention appliquée (${BACKUP_RETENTION_DAYS} jours)."
