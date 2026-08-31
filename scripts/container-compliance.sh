#!/bin/sh
set -eu

title="$1"

mkdir -p /scanroot/lib/apk/db /scanroot/etc
cp /lib/apk/db/installed /scanroot/lib/apk/db/installed
cp /etc/os-release /scanroot/etc/os-release
node /tools/generate-third-party-notices.mts --scan /scanroot/app \
  --lookup /lookup --apk-db /lib/apk/db/installed --out /licenses --title "$title"
SYFT_CHECK_FOR_APP_UPDATE=false syft scan dir:/scanroot \
  --select-catalogers "+javascript-package-cataloger" \
  -o spdx-json=/licenses/sbom.spdx.json
tar -C /licenses -czf /licenses/licenses.tar.gz licenses
rm -r /licenses/licenses
gzip -9 /licenses/sbom.spdx.json
