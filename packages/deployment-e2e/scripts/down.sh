#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/env.sh"

"$(kind_bin)" delete cluster --name "$CLUSTER"
