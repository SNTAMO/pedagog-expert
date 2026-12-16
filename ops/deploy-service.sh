#!/usr/bin/env bash
set -euo pipefail
source ops/sftp-session.sh
[[ "$SFTP_USERNAME" == pedagog ]]
[[ "$GITHUB_SHA" =~ ^[a-f0-9]{40}$ && "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]]
root=/var/www/pedagog-expert.ru
job="run-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
folder=".pedagog-deploy/$job"
remote=(ssh -T "${sftp_opts[@]}" -l "$SFTP_USERNAME" "$SFTP_HOST")
"${remote[@]}" "set -eu; cd '$root'; test \"\$(pwd -P)\" = '$root'; test \"\$(id -un)\" = pedagog; test ! -L .pedagog-deploy; umask 077; mkdir -p .pedagog-deploy; mkdir '$folder'; command -v python3 >/dev/null"
run_sftp <<BATCH
cd $root
put "$RUNNER_TEMP/site.tgz" "$folder/site.tgz"
put ops/activate-service.py "$folder/activate.py"
BATCH
digest=$(sha256sum "$RUNNER_TEMP/site.tgz" | cut -d' ' -f1)
script_digest=$(sha256sum ops/activate-service.py | cut -d' ' -f1)
echo 'Project delivered by SFTP.'
# The login password is sent over the pinned SSH channel on stdin for sudo only.
printf '%s\n' "$SFTP_PASSWORD" | "${remote[@]}" \
  "cd '$root' && printf '%s  %s\n' '$script_digest' '$folder/activate.py' '$digest' '$folder/site.tgz' | sha256sum -c --status && exec python3 -u '$folder/activate.py' '$GITHUB_SHA' '$job'"
