#!/usr/bin/env bash
# Installed root-owned. The deploy key may only stream a release to this receiver.
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
umask 077
site=/etc/caddy/pedagog-expert/site.caddy
state=/var/lib/pedagog-expert
exec 9>"$state/lock"
flock -w 90 9
IFS= read -r -n 42 revision
IFS= read -r -n 66 checksum
[[ "$revision" =~ ^[0-9a-f]{40}$ && "$checksum" =~ ^[0-9a-f]{64}$ ]]
tag="pedagog-expert:$revision"
tmp=$(mktemp -d "$state/.incoming.XXXXXXXX")
trap 'rm -f "$tmp/image.tgz" "$tmp/route" "$tmp/previous"; rmdir "$tmp"' EXIT
head -c 400000001 > "$tmp/image.tgz"
[[ $(stat -c %s "$tmp/image.tgz") -le 400000000 ]]
printf '%s  %s\n' "$checksum" "$tmp/image.tgz" | sha256sum --check --status
python3 - "$tmp/image.tgz" "$tag" <<'PY'
import json, sys, tarfile
from pathlib import PurePosixPath
with tarfile.open(sys.argv[1], 'r:gz') as package:
    total = 0
    manifest = None
    for entry in package:
        path = PurePosixPath(entry.name)
        total += entry.size
        if path.is_absolute() or '..' in path.parts or total > 1500000000 or not (entry.isdir() or entry.isfile()):
            sys.exit('Invalid image archive')
        if path == PurePosixPath('manifest.json'):
            if manifest is not None or entry.size > 1048576: sys.exit('Invalid image manifest')
            manifest = json.load(package.extractfile(entry))
    expected = sys.argv[2]
    if not isinstance(manifest, list) or len(manifest) != 1 or manifest[0].get('RepoTags') not in ([expected], ['docker.io/library/' + expected]):
        sys.exit('Unexpected image tag')
PY
docker image load --input "$tmp/image.tgz" >/dev/null
[[ "$(docker image inspect --format '{{ index .Config.Labels "org.opencontainers.image.revision" }}' "$tag")" == "$revision" ]]
active=$(sed -n 's/.*reverse_proxy 127\.0\.0\.1:\([0-9]*\)$/\1/p' "$site")
case "$active" in 3010) port=3011;; 3011|'') port=3010;; *) echo 'Unexpected active port'; exit 1;; esac
name="pedagog-expert-$port"
if docker container inspect "$name" >/dev/null 2>&1; then
  [[ "$(docker inspect --format '{{ index .Config.Labels "site" }}' "$name")" == pedagog-expert.ru ]]
  old_image=$(docker inspect --format '{{.Config.Image}}' "$name")
  docker rm -f "$name" >/dev/null
  if [[ "$old_image" == pedagog-expert:* && "$old_image" != "$tag" ]]; then docker image rm "$old_image" >/dev/null 2>&1 || true; fi
fi
docker run -d --name "$name" --label site=pedagog-expert.ru --restart unless-stopped \
  --security-opt no-new-privileges --cap-drop ALL --log-opt max-size=10m --log-opt max-file=2 \
  -p "127.0.0.1:$port:3000" -e ALLOW_INDEX=0 -e NEXT_PUBLIC_SERVER_URL=https://pedagog-expert.ru "$tag" >/dev/null
for i in {1..30}; do
  if curl -fsS --max-time 2 "http://127.0.0.1:$port/deployment-revision.txt" 2>/dev/null | grep -Fxq "$revision"; then break; fi
  sleep 2
done
/usr/local/lib/pedagog-expert/verify-site "http://127.0.0.1:$port" "$revision"
printf 'pedagog-expert.ru {\n  header X-Robots-Tag "noindex, nofollow"\n  reverse_proxy 127.0.0.1:%s\n}\n' "$port" > "$tmp/route"
cp "$site" "$tmp/previous"
cp "$site" "$state/previous.caddy"
switch_route() {
  install -m 0644 "$1" "$site.new"
  mv -f "$site.new" "$site"
  caddy validate --config /etc/caddy/Caddyfile >/dev/null && systemctl reload caddy
}
if ! switch_route "$tmp/route"; then switch_route "$tmp/previous"; exit 1; fi
for i in {1..8}; do
  if /usr/local/lib/pedagog-expert/verify-site https://pedagog-expert.ru "$revision"; then
    printf '%s\n' "$revision" > "$state/revision.new"
    mv "$state/revision.new" "$state/revision"
    exit 0
  fi
  sleep 5
done
switch_route "$tmp/previous"
echo 'HTTPS verification failed; restored previous route.' >&2
exit 1
