#!/bin/bash
# Runs docker compose for the release this script belongs to
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
exec docker compose --project-directory /srv/site/live \
  --file compose.production.yaml --file compose.vps.yaml \
  --env-file ../.env.docker --env-file release.env "$@"
