#!/usr/bin/env bash
set -euo pipefail
url=${1:?base URL}
revision=${2:?revision}
[[ "$revision" =~ ^[0-9a-f]{40}$ ]]
tmp=$(mktemp -d)
trap 'rm -f "$tmp/headers" "$tmp/body"; rmdir "$tmp"' EXIT
# A stalled response must not discard all previously verified pages.
# Keep all content, status and noindex assertions strict.
get() {
  local path=$1 attempt status
  local -a protocol=()
  for attempt in 1 2 3 4; do
    if status=$(curl "${protocol[@]}" --compressed --silent --show-error \
      --connect-timeout 8 --max-time 35 --speed-limit 1 --speed-time 12 \
      --dump-header "$tmp/headers" --output "$tmp/body" --write-out '%{http_code}' "$url$path"); then
      printf '%s' "$status"
      return 0
    fi
    if (( attempt < 4 )); then
      echo "Transfer interrupted for $path, retrying this URL ($attempt/3)." >&2
      protocol=(--http1.1)
      sleep 1
    fi
  done
  return 1
}
expect_status() {
  local actual
  actual=$(get "$1") || { echo "Connection failed for $1"; return 1; }
  [[ "$actual" == "$2" ]] || { echo "$1 returned HTTP $actual (expected $2)"; return 1; }
}
check_noindex_page() {
  local page=$1
  expect_status "$page" 200
  grep -Eiq '^x-robots-tag:.*noindex' "$tmp/headers" || { echo "$page has no noindex header"; exit 1; }
  grep -Eiq '<meta[^>]+name="robots"[^>]+content="[^"]*noindex' "$tmp/body" || { echo "$page has no noindex meta tag"; exit 1; }
  grep -Fq 'data-consent-counter="live"' "$tmp/body" || { echo "$page has no consent-gated analytics"; exit 1; }
}
for page in / /politika /programmy /programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya /blog; do
  check_noindex_page "$page"
  node - "$tmp/body" "$page" <<'NODE'
const fs = require('node:fs');
const phone = require('./data/site.json').org.phone;
const html = fs.readFileSync(process.argv[2], 'utf8');
const header = html.match(/<header\b[^>]*class="ped-header"[^>]*>([\s\S]*?)<\/header>/)?.[1] || '';
const link = header.match(/<a\b[^>]*class="ped-header-phone"[^>]*>([\s\S]*?)<\/a>/);
if (!phone || !link || !link[0].includes('href="tel:' + phone.replace(/[^+\d]/g, '') + '"')
    || link[1].replace(/<[^>]*>/g, '').trim() !== phone) {
  throw new Error('Missing or incorrect header phone on ' + process.argv[3]);
}
NODE
  if [[ "$page" == /politika ]]; then
    if grep -Fq 'data-course-quiz="launch"' "$tmp/body"; then echo "Unexpected quiz on $page"; exit 1; fi
  else
    grep -Fq 'data-course-quiz="launch"' "$tmp/body" || { echo "Missing quiz launcher on $page"; exit 1; }
  fi
done
echo 'Verified header phone text and tel link on all five main routes.'
blog_listing=$(cat "$tmp/body")
expect_status /deployment-revision.txt 200
[[ "$(cat "$tmp/body")" == "$revision" ]] || { echo 'The domain is serving a different revision'; exit 1; }
echo 'Verified deployed revision, noindex headers and meta on all five main routes.'
expect_status /images/quiz-shield.svg 200
cmp -s "$tmp/body" public/images/quiz-shield.svg || { echo 'Quiz illustration mismatch'; exit 1; }
echo 'Verified quiz launcher on home, catalog, course and blog, privacy exclusion and SVG.'
while read -r digest filename; do
  slug=${filename##*/}
  slug=${slug%.mdx}
  article="/blog/$slug"
  grep -Fq "href=\"$article\"" <<< "$blog_listing" || { echo "Missing link to $article in the blog"; exit 1; }
  check_noindex_page "$article"
  grep -Fq "property=\"og:type\" content=\"article\"" "$tmp/body" || { echo "Missing article metadata at $article"; exit 1; }
  if [[ "$slug" == "formy-promezhutochnoy-attestatsii-uchashchikhsya-v-shkole" ]]; then
    grep -Fq 'учитель не может сам поменять её на устный опрос' "$tmp/body" || { echo "Missing revised assessment guidance at $article"; exit 1; }
    grep -Fq 'fgosreestr.edsoo.ru/api/files/foop/33' "$tmp/body" || { echo "Missing assessment source at $article"; exit 1; }
    echo "Verified revised assessment guidance and federal curriculum source at $article."
  fi
  if [[ "$slug" == "psikhologo-pedagogicheskiy-konsilium-v-shkole" ]]; then
    image=/images/ppk-school-diagram.svg
    grep -Fq "src=\"$image\"" "$tmp/body" || { echo "Missing diagram at $article"; exit 1; }
    expect_status "$image" 200
    cmp -s "$tmp/body" "public$image" || { echo "Image mismatch: $image"; exit 1; }
    echo "Verified $image: HTTP 200 and exact file match."
  fi
  if [[ "$slug" == "kak-vybrat-kursy-povysheniya-kvalifikatsii-pedagogu" || "$slug" == "formy-promezhutochnoy-attestatsii-uchashchikhsya-v-shkole" ]]; then
    for suffix in 1440.webp 960.webp 640.webp 1-diagram.svg 2-diagram.svg; do
      image="/images/editorial/$slug-$suffix"
      grep -Fq "$image" "$tmp/body" || { echo "Missing $image at $article"; exit 1; }
    done
    for suffix in 1440.webp 960.webp 640.webp 1-diagram.svg 2-diagram.svg; do
      image="/images/editorial/$slug-$suffix"
      expect_status "$image" 200
      cmp -s "$tmp/body" "public$image" || { echo "Image mismatch: $image"; exit 1; }
      echo "Verified $image: HTTP 200 and exact file match."
    done
  fi
  expect_status "/preview/blog/$slug" 404
  echo "Verified $article: HTTP 200, linked in the blog, noindex header and meta."
done < ops/approved-articles.sha256
for image in /images/activity-rectangles-704.webp /images/activity-rectangles-diagram.webp; do
  expect_status "$image" 200
  cmp -s "$tmp/body" "public$image" || { echo "Image mismatch: $image"; exit 1; }
done
verification=/yandex_3a83d798aeba4f8c.html
expect_status "$verification" 200
cmp -s "$tmp/body" "public$verification" || { echo "Yandex verification file mismatch"; exit 1; }
echo "Verified $verification: HTTP 200 and exact file match."
expect_status /robots.txt 200
grep -Eq '^Disallow:[[:space:]]*/[[:space:]]*$' "$tmp/body"
expect_status /api/lead 503
expect_status /preview/blog/pk-ili-perepodgotovka 404
echo 'Revision, pages, noindex, draft visibility and lead GET guard verified.'
