#!/bin/bash
# Replaces the running release with the one in /srv/site/incoming: deploy.sh <image>
set -euo pipefail

root=/srv/site
incoming=$root/incoming
live=$root/live
previous=$root/previous

compose() {
  local release=$1
  shift
  bash "$release/deploy/server/compose.sh" "$@"
}

setting() {
  compose "$1" config --format json | jq --raw-output "$2"
}

env_value() {
  compose "$incoming" config --environment | sed -n "s/^$1=//p"
}

login() {
  local output
  if ! output=$(docker login "$1" --username "$2" --password-stdin <<< "$3" 2>&1); then
    echo "$output"
    echo "::error::Signing in to $1 as \"$2\" failed. $4"
    return 1
  fi
}

# A release names its image by digest, so going back to it never starts a newer one
pin_image() {
  local image=$1 pinned
  login "${image%%/*}" "$REGISTRY_USER" "$REGISTRY_TOKEN" 'The token comes from the workflow.'
  docker pull --quiet "$image"
  pinned=$(docker image inspect --format '{{json .RepoDigests}}' "$image" |
    jq --raw-output --exit-status --arg repository "${image%:*}@" \
      'map(select(startswith($repository)))[0]')
  docker pull --quiet "$pinned"
  echo "SITE_IMAGE=$pinned" > "$incoming/release.env"
}

pull_images() {
  local token
  token=$(env_value GHCR_TOKEN)
  if [[ -n $token ]]; then
    login ghcr.io "$(env_value GHCR_USERNAME)" "$token" \
      'Check GHCR_USERNAME and GHCR_TOKEN in .env.docker, then run server:setup.'
  fi
  compose "$incoming" pull --quiet --ignore-buildable --policy missing
}

backup_before_upgrade() {
  [[ -e $live/release.env ]] || return 0
  local from to
  from=$(setting "$live" .services.backend.image)
  to=$(setting "$incoming" .services.backend.image)
  [[ $from != "$to" ]] || return 0
  from=${from%@*}
  bash "$live/deploy/server/backup.sh" \
    "before-upgrade-from-${from##*:}-$(date +%Y%m%d-%H%M%S)"
}

activate() {
  rsync --archive --delete "$1/" "$live/" &&
    bash "$live/deploy/server/start.sh" &&
    compose "$live" exec -T caddy caddy reload --config /etc/caddy/Caddyfile
}

show_failure() {
  local failed
  mapfile -t failed < <(compose "$live" ps --all --format json | jq --raw-output '
    select(.Health == "unhealthy" or .State == "restarting" or
      (.State == "exited" and .ExitCode != 0)) | .Service')
  compose "$live" ps --all --format 'table {{.Service}}\t{{.Status}}'
  if [[ ${#failed[@]} -gt 0 ]]; then
    compose "$live" logs --tail 50 "${failed[@]}"
  fi
}

roll_back() {
  [[ -e $previous/release.env ]] || return 0
  echo '::group::Going back to the previous release'
  activate "$previous" || echo '::error::The previous release did not start either'
  echo '::endgroup::'
}

check_website() {
  local domain local=() problem
  domain=$(setting "$live" .services.caddy.environment.SITE_DOMAIN)
  if [[ $(setting "$live" .services.caddy.environment.INGRESS) == tunnel ]]; then
    problem='does not answer through Cloudflare Tunnel. Check "site logs cloudflared".'
  else
    local=(--resolve "$domain:443:127.0.0.1")
    problem='has no certificate yet. Check that its DNS record points to this server; Caddy keeps trying.'
  fi
  if curl --silent --fail --output /dev/null --max-time 5 \
    --retry 11 --retry-delay 5 --retry-all-errors \
    "${local[@]}" "https://$domain/healthz"; then
    echo "https://$domain is up"
  else
    echo "::warning::https://$domain $problem"
  fi
}

check_backup() {
  if [[ -n $(find "$root/backups/.last" -mtime +1) ]]; then
    echo '::warning::The last complete database backup is more than two days old. Run "journalctl -u site-backup" on the server.'
  fi
}

DOCKER_CONFIG=$(mktemp -d)
export DOCKER_CONFIG
trap 'rm -rf "$DOCKER_CONFIG"' EXIT
mkdir -p "$live"

pin_image "$1"
pull_images
backup_before_upgrade
compose "$incoming" run --rm provision

if [[ -e $live/release.env ]]; then
  rsync --archive --delete "$live/" "$previous/"
fi
if ! activate "$incoming"; then
  show_failure || true
  roll_back
  echo '::error::The new release did not start'
  exit 1
fi

docker image prune --all --force > /dev/null
check_website
check_backup
