#!/usr/bin/env bash
set -euo pipefail
source ops/sftp-session.sh
sftp_opts+=(-oControlMaster=auto -oControlPersist=60s -oControlPath="$RUNNER_TEMP/pedagog-ssh-%C")
[[ "$SFTP_USERNAME" == pedagog ]]
[[ "$GITHUB_SHA" =~ ^[a-f0-9]{40}$ && "$GITHUB_RUN_ID" =~ ^[0-9]+$ && "$GITHUB_RUN_ATTEMPT" =~ ^[0-9]+$ ]]
[[ -s "$RUNNER_TEMP/build.tgz" && -f "$RUNNER_TEMP/checked-revision" ]]
[[ "$(cat "$RUNNER_TEMP/checked-revision")" == "$GITHUB_SHA" ]]
root=/var/www/pedagog-expert.ru
job="run-$GITHUB_RUN_ID-$GITHUB_RUN_ATTEMPT"
folder=".pedagog-deploy/$job"
remote=(ssh -T "${sftp_opts[@]}" -oServerAliveInterval=20 -oServerAliveCountMax=3 -l "$SFTP_USERNAME" "$SFTP_HOST")
"${remote[@]}" "set -eu; cd '$root'; test \"\$(pwd -P)\" = '$root'; test \"\$(id -un)\" = pedagog; test ! -L .pedagog-deploy; umask 077; mkdir -p .pedagog-deploy; mkdir '$folder'; command -v python3 >/dev/null"
run_sftp <<BATCH
cd $root
put "$RUNNER_TEMP/site.tgz" "$folder/site.tgz"
put "$RUNNER_TEMP/build.tgz" "$folder/build.tgz"
put ops/activate-service.py "$folder/activate.py"
BATCH
digest=$(sha256sum "$RUNNER_TEMP/site.tgz" | cut -d' ' -f1)
build_digest=$(sha256sum "$RUNNER_TEMP/build.tgz" | cut -d' ' -f1)
script_digest=$(sha256sum ops/activate-service.py | cut -d' ' -f1)
echo 'Project delivered by SFTP.'
# The login password is sent over the pinned SSH channel on stdin for sudo only.
activation="cd '$root' || exit 1
umask 077
printf '%s  %s\n' '$script_digest' '$folder/activate.py' '$digest' '$folder/site.tgz' '$build_digest' '$folder/build.tgz' | sha256sum -c --status || exit 1
log='.pedagog-deploy/$job.log'
PEDAGOG_CHECKED_REVISION='$GITHUB_SHA' python3 -u '$folder/activate.py' '$GITHUB_SHA' '$job' > \"\$log\" 2>&1
status=\$?
if [ \"\$status\" -eq 0 ]; then
  grep -E '^(npm ci completed|prebuilt Next.js build installed|systemctl (start|restart) completed|The requested revision is already running)' \"\$log\"
  rm -f -- \"\$log\"
else
  tail -n 25 \"\$log\"
fi
exit \"\$status\""
printf '%s\n' "$SFTP_PASSWORD" | "${remote[@]}" "$activation"
