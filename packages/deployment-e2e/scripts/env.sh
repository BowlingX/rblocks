# shellcheck shell=bash
PACKAGE_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
REPO_DIR=$(cd "$PACKAGE_DIR/../.." && pwd)
CLUSTER=${E2E_CLUSTER:-rblocks-e2e}
NAMESPACE=rblocks-e2e
KIND_VERSION=v0.33.0

kind_bin() {
  if command -v kind > /dev/null; then
    command -v kind
    return
  fi
  local os arch bin sum
  os=$(uname -s | tr '[:upper:]' '[:lower:]')
  arch=$(uname -m | sed 's/x86_64/amd64/; s/aarch64/arm64/')
  bin="$PACKAGE_DIR/.cache/kind-$KIND_VERSION"
  case "$os-$arch" in
    darwin-arm64) sum=0c8c7dbe5e23594a198b786c4bc13dacc101fa6196b0cb0b23a1ca44e61f4b4f ;;
    darwin-amd64) sum=5a99f26f57246dc9319dd294803313197a0f34d33c525b3ea8b655db5916ece0 ;;
    linux-amd64) sum=aee6151561422756b764a4ae28e7f44cda5af5a9eead3cc9985112b1de8d8e0d ;;
    linux-arm64) sum=20022bee6cfcd5086cb7234d218e3454e6090022f2a8f55d1fa7fcf42c3867a2 ;;
    *) echo "No kind $KIND_VERSION binary for $os-$arch; install kind" >&2; return 1 ;;
  esac
  if [ ! -x "$bin" ]; then
    mkdir -p "$PACKAGE_DIR/.cache"
    curl -fsSL -o "$bin.download" "https://github.com/kubernetes-sigs/kind/releases/download/$KIND_VERSION/kind-$os-$arch"
    echo "$sum  $bin.download" | shasum -a 256 -c - > /dev/null
    chmod +x "$bin.download"
    mv "$bin.download" "$bin"
  fi
  echo "$bin"
}

k() {
  kubectl --context "kind-$CLUSTER" -n "$NAMESPACE" "$@"
}
