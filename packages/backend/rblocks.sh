#!/bin/sh
cd /app/packages/backend || exit 1
export LOG_FORMAT="${RBLOCKS_CLI_LOG_FORMAT:-auto}"
exec node --no-experimental-webstorage dist/cli.js "$@"
