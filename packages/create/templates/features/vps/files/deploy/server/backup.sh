#!/bin/bash
# Saves the database on the server and in the bucket: backup.sh [name]
set -euo pipefail

here=$(dirname "${BASH_SOURCE[0]}")
backups=/srv/site/backups
umask 077

dump() {
  bash "$here/compose.sh" exec -T postgres \
    pg_dump --username postgres --format custom rblocks > "$backups/$1.part"
  bash "$here/compose.sh" exec -T postgres pg_restore --list < "$backups/$1.part" > /dev/null
  mv "$backups/$1.part" "$backups/$1.dump"
}

upload() {
  if bash "$here/storage.sh" put "$1"; then
    echo "Saved $1 on the server and in the bucket"
  else
    echo "::warning::The database backup $1 is only on the server, not in the bucket"
    return 1
  fi
}

if [[ -n ${1:-} ]]; then
  if [[ ! $1 =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]]; then
    echo 'Name a backup with letters, digits, dots and dashes' >&2
    exit 2
  fi
  dump "$1"
  upload "$1" || true
  exit
fi

find "$backups" -name 'before-upgrade-*.dump' -mtime +90 -delete
daily=daily-$(date +%u)
monthly=monthly-$(date +%m)
dump "$daily"
if [[ $(date +%d) == 01 ]]; then
  ln --force "$backups/$daily.dump" "$backups/$monthly.dump"
  upload "$monthly"
fi
upload "$daily"
touch "$backups/.last"
