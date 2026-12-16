#!/usr/bin/env bash
set -euo pipefail
url=${1:?base URL}
revision=${2:?revision}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
tmp=$(mktemp -d)
trap 'rm -f "$tmp/headers" "$tmp/body"; rmdir "$tmp"' EXIT
get() { curl --silent --show-error --max-time 12 --dump-header "$tmp/headers" --output "$tmp/body" --write-out '%{http_code}' "$url$1"; }
for page in / /programmy /programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya; do
  [[ "$(get "$page")" == 200 ]]
  grep -Eiq '^x-robots-tag:.*noindex' "$tmp/headers"
  grep -Eiq '<meta[^>]+name="robots"[^>]+content="[^"]*noindex' "$tmp/body"
done
[[ "$(get /deployment-revision.txt)" == 200 && "$(cat "$tmp/body")" == "$revision" ]]
[[ "$(get /robots.txt)" == 200 ]]
grep -Eq '^Disallow:[[:space:]]*/[[:space:]]*$' "$tmp/body"
[[ "$(get /api/lead)" == 503 ]]
[[ "$(get /preview/blog/pk-ili-perepodgotovka)" == 404 ]]
echo 'Revision, pages, noindex, draft visibility and disabled leads verified.'
