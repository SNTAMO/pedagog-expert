#!/usr/bin/env bash
set -euo pipefail
source ops/sftp-session.sh
# pwd establishes that authentication and the SFTP subsystem actually work.
# Examine only conventional web directories and directories for this project.
# Failed optional cd commands leave cwd unchanged; start each one in the initial directory.
listing=$(printf 'pwd\n' | run_sftp)
home=$(sed -n 's/^Remote working directory: //p' <<<"$listing")
[[ "$home" == /* && "$home" != *$'\n'* && "$home" != *$'\r'* && "$home" != *'"'* && "$home" != *'\'* ]]
printf 'Authenticated SFTP starting directory: %s\n' "$home"
paths=(www wwwroot public_html httpdocs htdocs web pedagog-expert.ru www/pedagog-expert.ru
  www/pedagog-expert.ru/public_html domains/pedagog-expert.ru/public_html
  /var/www/pedagog-expert.ru /var/www/pedagog-expert.ru/public_html /var/www/html /srv/www/pedagog-expert.ru)
if [[ "$SFTP_USERNAME" =~ ^[a-zA-Z0-9_-]+$ ]]; then
  paths+=("/var/www/$SFTP_USERNAME/data/www/pedagog-expert.ru")
fi
{
  for dir in "${paths[@]}"; do
    printf 'cd "%s"\n-cd "%s"\npwd\n' "$home" "$dir"
  done
} | run_sftp > "$RUNNER_TEMP/pedagog-sftp-locations" 2>/dev/null
sed -n 's/^Remote working directory: //p' "$RUNNER_TEMP/pedagog-sftp-locations" | sort -u | while IFS= read -r dir; do
  if [[ "$dir" != "$home" ]]; then printf 'Accessible project/web directory: %s\n' "$dir"; fi
done
