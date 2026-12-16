#!/usr/bin/env bash
set -euo pipefail
source ops/sftp-session.sh
[[ "$SFTP_USERNAME" == pedagog ]] || { echo 'Configured login does not match the project account'; exit 1; }
ssh -T "${sftp_opts[@]}" -l "$SFTP_USERNAME" "$SFTP_HOST" bash -s <<'REMOTE'
set -eu
test "$(id -un)" = pedagog
cd /var/www/pedagog-expert.ru
printf 'Project path: %s\n' "$(pwd -P)"
test -w .
printf 'Node: '; node --version
printf 'npm: '; npm --version
systemctl show pedagog-expert.service --property=ActiveState,LoadState,WorkingDirectory,User
start=$(systemctl show pedagog-expert.service -p ExecStart --value)
case "$start" in *standalone*) echo 'Service command: standalone server.js';; *npm*start*) echo 'Service command: npm start';; *next*start*) echo 'Service command: next start';; *) echo 'Service command: other';; esac
for path in package.json .next/BUILD_ID .env.production.local; do if test -e "$path"; then printf 'Present: %s\n' "$path"; fi; done
df -Pm . | awk 'NR==2{print "Available disk MiB:",$4}'
awk '/^(MemAvailable|SwapTotal):/{print $1,$2,"KiB"}' /proc/meminfo
REMOTE
