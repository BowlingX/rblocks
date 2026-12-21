#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/env.sh"

KIND=$(kind_bin)
RELEASES=(a b)

build_images() {
  docker build -f "$REPO_DIR/packages/backend/Dockerfile" --target runner -t rblocks-backend:e2e "$REPO_DIR"
  for release in "${RELEASES[@]}"; do
    docker build -f "$REPO_DIR/packages/next-integration/Dockerfile" --target runner \
      --build-arg "NEXT_DEPLOYMENT_ID=e2e-$release" -t "rblocks-frontend:e2e-$release" "$REPO_DIR"
  done
}

random() {
  openssl rand -hex "${1:-16}"
}

create_secrets() {
  if k get secret backend > /dev/null 2>&1; then
    return
  fi
  local postgres owner client oauth mcp
  postgres=$(random)
  owner=$(random)
  client=$(random)
  oauth=$(random)
  mcp=$(random)
  k create secret generic postgres --from-literal=POSTGRES_PASSWORD="$postgres"
  k create secret generic provision \
    --from-literal=PROVISION_SUPERUSER_DATABASE_URL="postgres://postgres:$postgres@postgres:5432/postgres" \
    --from-literal=PROVISION_ADMIN_PASSWORD="$(random)"
  k create secret generic backend \
    --from-literal=DATABASE_URL="postgres://rblocks_client:$client@postgres:5432/rblocks" \
    --from-literal=OWNER_DATABASE_URL="postgres://rblocks_owner:$owner@postgres:5432/rblocks" \
    --from-literal=DB_ROLE_CLIENT_PASSWORD="$client" \
    --from-literal=BETTER_AUTH_SECRET="$(random 32)" \
    --from-literal=BLOCKS_OAUTH_CLIENT_SECRET="$oauth" \
    --from-literal=BLOCKS_MCP_CLIENT_SECRET="$mcp"
  k create secret generic site \
    --from-literal=BLOCKS_OAUTH_CLIENT_SECRET="$oauth" \
    --from-literal=BLOCKS_MCP_CLIENT_SECRET="$mcp" \
    --from-literal=BLOCKS_MCP_APP_SECRET="$(random)" \
    --from-literal=BLOCKS_REVALIDATE_SECRET="$(random)" \
    --from-literal=BLOCKS_PREVIEW_SECRET="$(random)" \
    --from-literal=BLOCKS_CLOUDFLARE_API_TOKEN="$(random)"
}

wait_for() {
  for name in "$@"; do
    k rollout status "deployment/$name" --timeout=300s
  done
}

ensure_cluster() {
  if ! "$KIND" get clusters | grep -qx "$CLUSTER"; then
    "$KIND" create cluster --name "$CLUSTER" --config "$PACKAGE_DIR/kind.yaml" --wait 120s
  fi
}

provision() {
  k delete job provision --ignore-not-found > /dev/null
  k apply -k "$PACKAGE_DIR/k8s/provision"
  for _ in $(seq 1 150); do
    case "$(k get job provision -o jsonpath='{.status.conditions[?(@.status=="True")].type}')" in
      *Complete*)
        k logs job/provision --tail=5
        return
        ;;
      *Failed*) break ;;
    esac
    sleep 2
  done
  k logs job/provision --tail=100 >&2 || true
  echo "Provisioning failed" >&2
  return 1
}

deploy_app() {
  local existed
  existed=$(k get deployment site --ignore-not-found -o name)
  k apply -k "$PACKAGE_DIR/k8s/app"
  if [ -n "$existed" ]; then
    k rollout restart deployment/backend deployment/site
  fi
  wait_for backend site
}

create_writer() {
  local secret
  secret=$(k exec deployment/backend -- rblocks oauth-client create --json --replace \
    --client-id e2e-writer --scopes content:read,content:write,publish:read,document:publish |
    tail -n 1 | node -e 'process.stdin.on("data", (d) => process.stdout.write(JSON.parse(d).clientSecret))')
  k create secret generic e2e-writer --from-literal=CLIENT_ID=e2e-writer --from-literal=CLIENT_SECRET="$secret" \
    --dry-run=client -o yaml | k apply -f - > /dev/null
}

ensure_cluster &
cluster_pid=$!
if [ "${E2E_SKIP_BUILD:-}" != "1" ]; then
  build_images
fi
wait "$cluster_pid"

kubectl --context "kind-$CLUSTER" apply -f "$PACKAGE_DIR/k8s/base/namespace.yaml"
create_secrets
k apply -k "$PACKAGE_DIR/k8s/base"
"$KIND" load docker-image --name "$CLUSTER" rblocks-backend:e2e "${RELEASES[@]/#/rblocks-frontend:e2e-}"
wait_for postgres valkey jaeger fake-cdn gate
provision
deploy_app
create_writer
echo "Cluster kind-$CLUSTER is ready: kubectl --context kind-$CLUSTER -n $NAMESPACE get pods"
