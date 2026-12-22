#!/usr/bin/env bash
set -euo pipefail
source ops/sftp-session.sh
sftp_opts+=(-oControlMaster=auto -oControlPersist=60s -oControlPath="$RUNNER_TEMP/pedagog-ssh-%C")
[[ "$SFTP_USERNAME" == pedagog ]]
[[ "$GITHUB_SHA" =~ ^[a-f0-9]{40}$ && "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]]
root=/var/www/pedagog-expert.ru
job="run-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
folder=".pedagog-deploy/$job"
remote=(ssh -T "${sftp_opts[@]}" -oServerAliveInterval=20 -oServerAliveCountMax=3 -l "$SFTP_USERNAME" "$SFTP_HOST")
"${remote[@]}" "set -eu; cd '$root'; test \"\$(pwd -P)\" = '$root'; test \"\$(id -un)\" = pedagog; test ! -L .pedagog-deploy; umask 077; mkdir -p .pedagog-deploy; mkdir '$folder'; command -v python3 >/dev/null"
run_sftp <<BATCH
cd $root
put "$RUNNER_TEMP/site.tgz" "$folder/site.tgz"
put ops/activate-service.py "$folder/activate.py"
BATCH
digest=$(sha256sum "$RUNNER_TEMP/site.tgz" | cut -d' ' -f1)
script_digest=$(sha256sum ops/activate-service.py | cut -d' ' -f1)
echo 'Project delivered by SFTP.'
checked_revision=""
if [[ -f "$RUNNER_TEMP/checked-revision" ]] && [[ "$(cat "$RUNNER_TEMP/checked-revision")" == "$GITHUB_SHA" ]]; then
  checked_revision=$GITHUB_SHA
fi
# The login password is sent over the pinned SSH channel on stdin for sudo only.
activation="cd '$root' || exit 1
umask 077
printf '%s  %s\n' '$script_digest' '$folder/activate.py' '$digest' '$folder/site.tgz' | sha256sum -c --status || exit 1
log='.pedagog-deploy/$job.log'
PEDAGOG_CHECKED_REVISION='$checked_revision' python3 -u '$folder/activate.py' '$GITHUB_SHA' '$job' > \"\$log\" 2>&1
status=\$?
if [ \"\$status\" -eq 0 ]; then
  grep -E '^(npm (ci|run build) completed|systemctl (start|restart) completed|The requested revision is already running)' \"\$log\"
  rm -f -- \"\$log\"
else
  tail -n 25 \"\$log\"
fi
exit \"\$status\""
printf '%s\n' "$SFTP_PASSWORD" | "${remote[@]}" "$activation"
