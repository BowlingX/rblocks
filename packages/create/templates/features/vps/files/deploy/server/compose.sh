#!/bin/bash
# Runs docker compose for the release this script belongs to
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
files=(--file compose.production.yaml)
for file in compose.*.yaml; do
  [[ $file == compose.production.yaml ]] || files+=(--file "$file")
done
exec docker compose --project-directory /srv/site/live "${files[@]}" \
  --env-file ../.env.docker --env-file release.env "$@"
