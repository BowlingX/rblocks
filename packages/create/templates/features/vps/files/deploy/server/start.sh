#!/bin/bash
# Starts the release this script belongs to without migrating the database, the
# site after everything it needs, and waits until it is healthy
set -euo pipefail

here=$(dirname "${BASH_SOURCE[0]}")

start() {
  bash "$here/compose.sh" up --detach --no-deps --wait --wait-timeout 300 "$@"
}

services=$(bash "$here/compose.sh" config --services)
mapfile -t needed < <(grep --invert-match --line-regexp -e provision -e site <<< "$services")
start "${needed[@]}"
start --remove-orphans site
