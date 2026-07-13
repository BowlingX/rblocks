#!/bin/sh
set -e

if [ -z "$1" ] || [ "$1" = "server" ]; then
  exec node dist/server.js
else
  exec node dist/cli.js "$@"
fi
