#!/bin/bash
# Replaces the database with a backup from the server or the bucket: restore.sh [name]
set -euo pipefail

here=$(dirname "${BASH_SOURCE[0]}")
backups=/srv/site/backups
download=$backups/.download.dump
name=${1:-}

compose() {
  bash "$here/compose.sh" "$@"
}

sql() {
  compose exec -T postgres psql --username postgres --quiet --no-align --tuples-only \
    --set ON_ERROR_STOP=1 --command "$1"
}

has_database() {
  [[ -n $(sql "select 1 from pg_database where datname = '$1'") ]]
}

rename_database() {
  sql "select pg_terminate_backend(pid) from pg_stat_activity where datname = '$1'" > /dev/null
  sql "alter database $1 rename to $2"
}

drop_database() {
  compose exec -T postgres dropdb --username postgres --if-exists --force "$1"
}

# The site's container keeps the pages it rendered from the database it ran on
stop_site() {
  compose rm --stop --force site
  compose stop backend
}

put_back() {
  trap - EXIT
  set +e
  compose logs --tail 50 site
  echo "Restoring $name failed. Going back to the database from before."
  stop_site
  if has_database replaced; then
    drop_database rblocks
    rename_database replaced rblocks
  fi
  bash "$here/start.sh" && echo 'The site runs on the database from before.'
  exit 1
}

if [[ -z $name ]]; then
  echo 'Name one of these backups. On this server:'
  find "$backups" -name '[!.]*.dump' -printf '  %TY-%Tm-%Td %TH:%TM  %f\n' |
    sed 's/\.dump$//' | sort --reverse
  echo 'In the bucket:'
  bash "$here/storage.sh" list
  exit 2
fi

# A dropped connection does not stop the restore halfway
trap '' HUP
exec &> >(tee --ignore-interrupts --output-error=warn /srv/site/restore.log)
umask 077

if has_database replaced; then
  echo 'An earlier restore was interrupted, and the database from before it still exists as "replaced".'
  echo 'If the site shows what it should, drop it and run this again:'
  echo '  site exec postgres dropdb --username postgres replaced'
  exit 1
fi
file=$backups/$name.dump
if [[ ! -e $file ]]; then
  file=$download
  if ! bash "$here/storage.sh" get "$name" "$file"; then
    echo "There is no backup named $name on the server or in the bucket"
    exit 1
  fi
fi
compose exec -T postgres pg_restore --list < "$file" > /dev/null
if [[ $name != before-restore ]]; then
  bash "$here/backup.sh" before-restore
fi

trap put_back EXIT
stop_site
rename_database rblocks replaced
compose exec -T postgres pg_restore --username postgres --dbname postgres \
  --create --exit-on-error < "$file"
compose run --rm provision
bash "$here/start.sh"
trap - EXIT
drop_database replaced
rm -f "$download"
echo "Restored $name"
