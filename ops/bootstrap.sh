#!/usr/bin/env bash
# Run once through the manual Actions workflow on this project's Debian VPS.
set -euo pipefail
[[ $(id -u) == 0 ]]
. /etc/os-release
[[ "$ID" == debian && "$VERSION_ID" == 13 && "$(dpkg --print-architecture)" == amd64 ]]
cd "$(dirname "$0")"
read -r algorithm public_key _ < deploy.pub
[[ "$algorithm" == ssh-ed25519 && "$public_key" =~ ^[A-Za-z0-9+/=]+$ ]]
ssh-keygen -lf deploy.pub >/dev/null
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y --no-install-recommends docker.io caddy curl sudo ca-certificates python3
systemctl enable --now docker caddy
account=pedagog-deploy
home=/var/lib/pedagog-deploy
if ! id "$account" >/dev/null 2>&1; then
  useradd --system --create-home --home-dir "$home" --shell /bin/sh "$account"
fi
[[ "$(getent passwd "$account" | cut -d: -f6)" == "$home" ]]
install -d -m 0755 /usr/local/lib/pedagog-expert /etc/caddy/pedagog-expert
install -d -m 0700 /var/lib/pedagog-expert
install -m 0755 receive.sh /usr/local/lib/pedagog-expert/receive
install -m 0755 verify-site.sh /usr/local/lib/pedagog-expert/verify-site
site=/etc/caddy/pedagog-expert/site.caddy
if [[ ! -e "$site" ]]; then
  printf 'pedagog-expert.ru {\n header X-Robots-Tag "noindex, nofollow"\n respond 503\n}\n' > "$site"
fi
config=/etc/caddy/Caddyfile
import="import $site"
if ! grep -Fxq "$import" "$config"; then
  saved=$(mktemp /etc/caddy/.pedagog-before.XXXXXXXX)
  cp -p "$config" "$saved"
  candidate=$(mktemp /etc/caddy/.pedagog-config.XXXXXXXX)
  cat "$config" > "$candidate"
  printf '\n%s\n' "$import" >> "$candidate"
  caddy validate --adapter caddyfile --config "$candidate"
  chmod --reference="$config" "$candidate"
  chown --reference="$config" "$candidate"
  mv "$candidate" "$config"
  if ! systemctl reload caddy; then cp -p "$saved" "$config"; systemctl reload caddy; exit 1; fi
fi
printf '%s ALL=(root) NOPASSWD: /usr/local/lib/pedagog-expert/receive ""\n' "$account" > /etc/sudoers.d/.pedagog-deploy.new
chmod 0440 /etc/sudoers.d/.pedagog-deploy.new
visudo -cf /etc/sudoers.d/.pedagog-deploy.new
mv /etc/sudoers.d/.pedagog-deploy.new /etc/sudoers.d/pedagog-deploy
chown root:root "$home"
chmod 0755 "$home"
install -d -m 0755 -o root -g root "$home/.ssh"
printf 'restrict,command="/usr/bin/sudo -n /usr/local/lib/pedagog-expert/receive" %s %s pedagog-expert-actions\n' "$algorithm" "$public_key" > "$home/.ssh/authorized_keys.new"
chmod 0644 "$home/.ssh/authorized_keys.new"
mv "$home/.ssh/authorized_keys.new" "$home/.ssh/authorized_keys"
