#!/usr/bin/env bash
# Source this file in a GitHub-hosted runner. No remote shell is involved.
set -euo pipefail
SFTP_HOST=212.193.186.25
: "${SFTP_USERNAME:?Missing Actions secret SFTP_USERNAME}" "${SFTP_PASSWORD:?Missing Actions secret SFTP_PASSWORD}"
[[ "$SFTP_USERNAME" =~ ^[[:alnum:]_.@-]+$ && "$SFTP_USERNAME" != -* ]]
umask 077
known="$RUNNER_TEMP/pedagog-sftp-known-hosts"
for delay in 0 5 10 15; do
  sleep "$delay"
  if ssh-keyscan -4 -T 5 -p 22 -t ed25519 "$SFTP_HOST" > "$known" 2>/dev/null && [[ -s "$known" ]]; then break; fi
done
# Pin the previous successful key exchange with this same IP in Actions run 49801379819.
observed=$(ssh-keygen -E sha256 -lf "$known" | awk '{print $2}')
[[ "$observed" == 'SHA256:of8sGG9Sy31DE9Izw4IybrXjCSfxxWfgoPEKfH61MTk' ]] || { echo 'VPS host key changed or unavailable'; exit 1; }
export SSH_ASKPASS="$RUNNER_TEMP/pedagog-sftp-askpass" SSH_ASKPASS_REQUIRE=force DISPLAY=:0
printf '%s\n' '#!/bin/sh' 'printf "%s\n" "$SFTP_PASSWORD"' > "$SSH_ASKPASS"
chmod 700 "$SSH_ASKPASS"
sftp_opts=(-4 -F /dev/null -oBatchMode=no -oStrictHostKeyChecking=yes -oHostKeyAlgorithms=ssh-ed25519
  -o "UserKnownHostsFile=$known" -oGlobalKnownHostsFile=/dev/null -oIdentitiesOnly=yes -oPubkeyAuthentication=no
  -oPreferredAuthentications=password,keyboard-interactive -oNumberOfPasswordPrompts=1 -oConnectTimeout=15)
run_sftp() { sftp "${sftp_opts[@]}" -o "User=$SFTP_USERNAME" -b - "$SFTP_HOST"; }
