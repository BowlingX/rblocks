#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/env.sh"

k get pods -o wide
for selector in app=backend app=site app=fake-cdn app=gate; do
  echo "::group::$selector"
  k logs -l "$selector" --prefix --tail="${1:-300}" || true
  echo "::endgroup::"
done
k logs job/provision --tail="${1:-300}" || true
