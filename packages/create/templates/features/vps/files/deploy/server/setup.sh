#!/bin/bash
# Prepares an Ubuntu server as root: setup.sh [tailscale]. Run it through
# setup.ts, which deletes its folder afterwards; running it again is safe. Prints
# what GitHub needs to connect as JSON, everything else goes to stderr.
set -euo pipefail

tailscale=${1:-}
files=$(dirname "${BASH_SOURCE[0]}")
root=/srv/site
exec 3>&1 1>&2
export LC_ALL=C.UTF-8 DEBIAN_FRONTEND=noninteractive

step() {
  printf '\n\033[1m%s\033[0m\n' "$1"
}

quietly() {
  local output
  if ! output=$("$@" 2>&1); then
    echo "$output"
    return 1
  fi
}

wait_for_apt() {
  while fuser /var/lib/dpkg/lock-frontend /var/lib/apt/lists/lock > /dev/null 2>&1; do
    sleep 2
  done
}

. /etc/os-release
if [[ $ID != ubuntu || ${VERSION_ID%%.*} -lt 24 ]]; then
  echo "This setup needs Ubuntu 24.04 or newer, not $PRETTY_NAME"
  exit 1
fi
login_home=$(getent passwd "${SUDO_USER:-root}" | cut -d : -f 6)
if [[ ! -s $login_home/.ssh/authorized_keys ]]; then
  echo 'This setup turns off signing in with a password. Add your SSH key with ssh-copy-id first.'
  exit 1
fi

step 'Configuring the server, which takes a few minutes the first time'
if ! command -v cloud-init > /dev/null; then
  mkdir -p /etc/cloud
  touch /etc/cloud/cloud-init.disabled
  wait_for_apt
  quietly apt-get update
  quietly apt-get install --yes cloud-init
fi
cloud-init status --wait > /dev/null || true
python3 - "$files/cloud-config.yaml" > "$files/runcmd.sh" << 'PYTHON'
import shlex, sys, yaml

MODULES = {"write_files", "users", "apt", "packages", "package_update", "package_upgrade"}
with open(sys.argv[1]) as file:
    config = yaml.safe_load(file)
unknown = sorted(config.keys() - MODULES - {"runcmd"})
if unknown:
    sys.exit(f"server:setup cannot apply {', '.join(unknown)} of cloud-config.yaml; use runcmd for it")
for command in config["runcmd"]:
    print(command if isinstance(command, str) else shlex.join(command))
PYTHON
for module in write_files users_groups apt_configure package_update_upgrade_install; do
  quietly cloud-init single --name "$module" --frequency always \
    --file "$files/cloud-config.yaml"
done
quietly sh "$files/runcmd.sh"
quietly runuser --user deploy -- docker ps

step 'Letting GitHub Actions deploy'
ssh-keygen -q -t ed25519 -N '' -C github-actions -f "$files/key"
authorized_keys=/home/deploy/.ssh/authorized_keys
printf 'restrict,command="/usr/local/bin/site-deploy" %s\n' "$(cat "$files/key.pub")" \
  > "$authorized_keys"
chown deploy:deploy "$authorized_keys"
chmod 600 "$authorized_keys"
install -m 755 "$files/receive.sh" /usr/local/bin/site-deploy
install -m 600 -o deploy -g deploy "$files/../../.env.docker" "$root/.env.docker"

if [[ $tailscale == tailscale ]]; then
  step 'Joining the tailnet'
  if ! command -v tailscale > /dev/null; then
    curl --fail --silent --show-error --location https://tailscale.com/install.sh \
      --output "$files/tailscale.sh"
    wait_for_apt
    quietly sh "$files/tailscale.sh"
  fi
  tailscale up --advertise-tags=tag:server
fi

if grep --quiet --line-regexp 'INGRESS=tunnel' "$root/.env.docker"; then
  step 'Closing the web ports, since requests come through Cloudflare Tunnel'
  for port in 80/tcp 443; do quietly ufw delete allow "$port"; done
fi

public_ssh=true
if grep --quiet '^22/tcp  *DENY' <<< "$(ufw status)"; then
  public_ssh=false
fi
address=$(ip -4 -json route get 1.1.1.1 | jq --raw-output '.[0].prefsrc')
private='^(10|192\.168|172\.(1[6-9]|2[0-9]|3[01])|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7]))\.'
if [[ $address =~ $private ]]; then
  address=$(curl --silent --fail --ipv4 --max-time 10 https://checkip.amazonaws.com || echo "$address")
fi
tailnet=$(tailscale ip -4 2> /dev/null || true)
jq --null-input \
  --arg address "$address" --arg tailnet "$tailnet" --argjson publicSsh "$public_ssh" \
  --arg hostKey "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)" \
  --rawfile privateKey "$files/key" \
  '{ $address, $tailnet, $publicSsh, $hostKey, $privateKey }' >&3
