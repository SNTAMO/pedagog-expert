#!/usr/bin/env bash
# Sourced by Actions. Only public host-key handshakes are retried.
set -euo pipefail
: "${VPS_HOST:?Missing VPS address}"
[[ "$VPS_HOST" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]]
umask 077
known="$RUNNER_TEMP/pedagog_known_hosts"
for delay in 0 5 10 15; do
  sleep "$delay"
  if ssh-keyscan -4 -T 5 -t ed25519 "$VPS_HOST" > "$known" 2>/dev/null && [[ -s "$known" ]]; then break; fi
done
[[ -s "$known" ]] || { echo 'SSH handshake failed'; exit 1; }
observed=$(ssh-keygen -lf "$known" -E sha256 | awk '{print $2}')
[[ "$observed" =~ ^SHA256:[A-Za-z0-9+/]{43}$ ]]
printf 'Observed public ED25519 fingerprint: %s\n' "$observed"
[[ "${VPS_FINGERPRINT:-}" =~ ^SHA256:[A-Za-z0-9+/]{43}$ ]] || { echo 'Trusted ED25519 fingerprint required before authentication'; exit 1; }
[[ "$observed" == "$VPS_FINGERPRINT" ]] || { echo 'Host fingerprint mismatch'; exit 1; }
ssh_opts=(-4 -T -F /dev/null -o "UserKnownHostsFile=$known" -o GlobalKnownHostsFile=/dev/null
  -o StrictHostKeyChecking=yes -o HostKeyAlgorithms=ssh-ed25519 -o IdentitiesOnly=yes
  -o ForwardAgent=no -o ClearAllForwardings=yes -o ConnectTimeout=15)
