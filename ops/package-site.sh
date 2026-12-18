#!/usr/bin/env bash
set -euo pipefail
revision=${1:?revision}
archive=${2:?archive}
articles=()
hashes=()
while read -r digest article extra; do
  [[ "$digest" =~ ^[a-f0-9]{64}$ && "$article" =~ ^content/blog/[a-z0-9]+(-[a-z0-9]+)*\.mdx$ && -z "$extra" ]] || { echo 'Invalid approved article entry'; exit 1; }
  articles+=("$article")
  hashes+=("$digest")
done < ops/approved-articles.sha256

git -c core.autocrlf=false archive --format=tar.gz -o "$archive" "$revision" -- \
  src public data content/authors.json scripts package.json package-lock.json \
  next.config.ts tsconfig.json postcss.config.mjs eslint.config.mjs "${articles[@]}"
files=$(tar -tzf "$archive")
grep -Fxq package.json <<< "$files"
grep -Fxq data/programs.json <<< "$files"
if grep -Eq '(^|/)(\.env([^/]*)(/|$)|\.git(/|$)|node_modules/)|^data/leads/' <<< "$files"; then
  echo 'Private files in the package'; exit 1
fi
diff -u <(printf '%s\n' "${articles[@]}" | sed '/^$/d' | sort) \
        <(awk '/^content\/blog\// && !/\/$/' <<< "$files" | sort)
for i in "${!articles[@]}"; do
  actual=$(tar -xOzf "$archive" "${articles[i]}" | sha256sum)
  [[ "${actual%% *}" == "${hashes[i]}" ]] || { echo "Article differs from the approved version: ${articles[i]}"; exit 1; }
done
