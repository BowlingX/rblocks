#!/bin/bash
# The only command the GitHub deploy key may run. Its input is a registry token
# on the first line, then the release as a compressed tar archive.
set -euo pipefail

root=/srv/site
read -r image user <<< "${SSH_ORIGINAL_COMMAND:-}"
if [[ ! $image =~ ^[a-z0-9][a-z0-9._:/-]*:[A-Za-z0-9._-]+$ ]]; then
  echo 'Expected an image reference and a registry user' >&2
  exit 2
fi

exec 9> "$root/.lock"
flock 9

IFS= read -r token
rm -rf "$root/incoming"
mkdir "$root/incoming"
tar --extract --gzip --directory "$root/incoming"

# tee keeps reading when the connection drops, so the deployment still finishes
REGISTRY_USER=$user REGISTRY_TOKEN=$token \
  bash "$root/incoming/deploy/server/deploy.sh" "$image" 2>&1 |
  tee --output-error=warn "$root/deploy.log"
