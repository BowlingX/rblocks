#!/bin/sh
set -e

if [ "$1" = "rblocks" ]; then
  shift
  exec /usr/local/bin/rblocks "$@"
fi

if [ -z "$1" ] || [ "$1" = "server" ]; then
  unset PROVISION_SUPERUSER_DATABASE_URL PROVISION_ADMIN_PASSWORD
  exec node --no-experimental-webstorage dist/server.js
else
  exec /usr/local/bin/rblocks "$@"
fi
