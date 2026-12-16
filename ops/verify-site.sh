#!/usr/bin/env bash
set -euo pipefail
url=${1:?base URL}
revision=${2:?revision}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
tmp=$(mktemp -d)
trap 'rm -f "$tmp/headers" "$tmp/body"; rmdir "$tmp"' EXIT
get() { curl --compressed --silent --show-error --connect-timeout 8 --max-time 35 --dump-header "$tmp/headers" --output "$tmp/body" --write-out '%{http_code}' "$url$1"; }
expect_status() {
  local actual
  actual=$(get "$1") || { echo "Connection failed for $1"; return 1; }
  [[ "$actual" == "$2" ]] || { echo "$1 returned HTTP $actual (expected $2)"; return 1; }
}
for page in / /programmy /programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya; do
  expect_status "$page" 200
  grep -Eiq '^x-robots-tag:.*noindex' "$tmp/headers" || { echo "$page has no noindex header"; exit 1; }
  grep -Eiq '<meta[^>]+name="robots"[^>]+content="[^"]*noindex' "$tmp/body" || { echo "$page has no noindex meta tag"; exit 1; }
done
expect_status /deployment-revision.txt 200
[[ "$(cat "$tmp/body")" == "$revision" ]] || { echo 'The domain is serving a different revision'; exit 1; }
expect_status /robots.txt 200
grep -Eq '^Disallow:[[:space:]]*/[[:space:]]*$' "$tmp/body"
expect_status /api/lead 503
expect_status /preview/blog/pk-ili-perepodgotovka 404
echo 'Revision, pages, noindex, draft visibility and disabled leads verified.'
