#!/bin/bash
# Copies database backups to the bucket and back: storage.sh put <name>,
# storage.sh get <name> <file> or storage.sh list. Every server has a folder of
# its own; a name with a slash belongs to another server.
set -euo pipefail

here=$(dirname "${BASH_SOURCE[0]}")
action=$1
name=${2:-}
[[ $name == */* ]] || name=$(hostname)-$(head -c 8 /etc/machine-id)/$name

settings=$(bash "$here/compose.sh" config --format json | jq --raw-output '
  .services.backend.environment
  | map_values((. // "") | gsub("\\$\\$"; "$"))
  | if .S3_ENDPOINT == "" or .S3_BUCKET == "" then
      error("S3_ENDPOINT and S3_BUCKET are not set")
    else . end
  | .S3_BUCKET as $bucket
  | (.S3_ENDPOINT | sub("/+$"; "")) as $endpoint
  | if .S3_FORCE_PATH_STYLE == "false" then
      $endpoint | sub("://"; "://\($bucket).")
    else
      "\($endpoint)/\($bucket)"
    end,
    "aws:amz:\(if .S3_REGION == "" then "us-east-1" else .S3_REGION end):s3",
    "user = \("\(.S3_ACCESS_KEY_ID):\(.S3_SECRET_ACCESS_KEY)" | tojson)"
')
{
  read -r bucket
  read -r signature
  read -r credentials
} <<< "$settings"

s3() {
  curl --silent --show-error --fail --aws-sigv4 "$signature" --config - "$@" \
    <<< "$credentials"
}

case $action in
  put)
    s3 --upload-file "/srv/site/backups/$2.dump" "$bucket/backups/$name.dump"
    ;;
  get)
    s3 --output "$3" "$bucket/backups/$name.dump"
    ;;
  list)
    s3 "$bucket/?list-type=2&prefix=backups%2F" | python3 -c '
import sys
from datetime import datetime
from xml.etree import ElementTree

for item in ElementTree.parse(sys.stdin).iterfind("{*}Contents"):
    saved = datetime.fromisoformat(item.findtext("{*}LastModified")).astimezone()
    name = item.findtext("{*}Key").removeprefix("backups/").removesuffix(".dump")
    print(f"  {saved:%Y-%m-%d %H:%M}  {name}")
' | sort --reverse
    ;;
esac
