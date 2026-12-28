"""Install one reviewed site archive as the project user, in the systemd working directory."""
import fcntl
import getpass
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tarfile
import time

ROOT = Path("/var/www/pedagog-expert.ru")
STATE = ROOT / ".pedagog-deploy"
SERVICE = "pedagog-expert.service"
OPTIONS = {
    "NEXT_PUBLIC_SERVER_URL": "https://pedagog-expert.ru",
    "ALLOW_INDEX": "0",
    "PEDAGOG_METRIKA_ENABLED": "1",
    "PEDAGOG_VPS_BUILD": "1",
}
ENV_FILE = ".env.production.local"
REV_FILE = "public/deployment-revision.txt"


def site_file(name):
    path = ROOT / name
    if name.startswith("/") or ".." in Path(name).parts or path.resolve() != path or not path.is_relative_to(ROOT):
        raise ValueError("Unexpected deployment path")
    return path


def replace_file(target, source):
    target.parent.mkdir(parents=True, exist_ok=True)
    staged = target.with_name(target.name + ".pedagog-tmp")
    with staged.open("xb") as output:
        with source.open("rb") as reader:
            shutil.copyfileobj(reader, output)
    try:
        shutil.copymode(source, staged)
        staged.replace(target)
    finally:
        staged.unlink(missing_ok=True)


def systemctl(*args):
    return subprocess.check_output(["systemctl", *args, SERVICE], text=True).strip()


def main():
    revision, job = sys.argv[1:]
    if not re.fullmatch("[0-9a-f]{40}", revision) or not re.fullmatch(r"run-\d+-\d+", job):
        raise ValueError("Invalid release arguments")
    if Path.cwd().resolve() != ROOT or getpass.getuser() != "pedagog":
        raise RuntimeError("Unexpected service user or working directory")
    if systemctl("show", "-p", "WorkingDirectory", "--value") != str(ROOT) or systemctl("show", "-p", "LoadState", "--value") != "loaded":
        raise RuntimeError("The configured service is unavailable or its working directory changed")

    password = sys.stdin.buffer.readline()
    def control(action):
        subprocess.run(["sudo", "-S", "-p", "", "systemctl", action, SERVICE], input=password, check=True)

    work = STATE / job
    stage = work / "stage"
    compiled = work / "compiled"
    backup = work / "backup"
    state_file = STATE / "current.json"
    previous = json.loads(state_file.read_text()) if state_file.exists() else {}
    was_active = systemctl("show", "-p", "ActiveState", "--value") == "active"
    if previous.get("revision") == revision and was_active and (ROOT / ".next/BUILD_ID").is_file():
        print("The requested revision is already running.")
        shutil.rmtree(work)
        return
    if os.environ.get("PEDAGOG_CHECKED_REVISION") != revision:
        raise RuntimeError("The runner did not validate this revision")
    stage.mkdir()
    compiled.mkdir()
    backup.mkdir()
    with tarfile.open(work / "site.tgz") as bundle:
        for member in bundle:
            if member.isdir():
                continue
            if not member.isreg() or not member.name or member.name.startswith("/") or ".." in Path(member.name).parts:
                raise ValueError("Invalid entry in source package")
            target = stage / member.name
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.extractfile(member) as reader, target.open("xb") as output:
                shutil.copyfileobj(reader, output)
            target.chmod(0o644)

    with tarfile.open(work / "build.tgz") as bundle:
        for member in bundle:
            name = Path(member.name)
            if not name.parts or name.parts[0] != ".next" or ".." in name.parts or member.name.startswith("/"):
                raise ValueError("Invalid entry in compiled package")
            if member.isdir():
                continue
            if not member.isreg():
                raise ValueError("Invalid entry in compiled package")
            target = compiled / name
            target.parent.mkdir(parents=True, exist_ok=True)
            with bundle.extractfile(member) as reader, target.open("xb") as output:
                shutil.copyfileobj(reader, output)
            target.chmod(0o644)
    if not (compiled / ".next/BUILD_ID").is_file():
        raise RuntimeError("The compiled package is missing .next/BUILD_ID")

    if not (stage / "package.json").is_file():
        raise RuntimeError("The archive must have package.json at the root")
    (stage / REV_FILE).write_text(revision + "\n")
    env_path = site_file(ENV_FILE)
    existing = env_path.read_text() if env_path.exists() else ""
    kept = [line for line in existing.splitlines() if not re.match(r"^\s*(?:export\s+)?(?:NEXT_PUBLIC_SERVER_URL|ALLOW_INDEX|PEDAGOG_METRIKA_ENABLED|PEDAGOG_VPS_BUILD)\s*=", line)]
    (stage / ENV_FILE).write_text("\n".join([*kept, *(f"{k}={v}" for k, v in OPTIONS.items())]) + "\n")
    (stage / ENV_FILE).chmod(0o600)

    managed = sorted(str(f.relative_to(stage)) for f in stage.rglob("*") if f.is_file())
    changed = sorted(set(managed) | set(previous.get("files", [])))
    for name in changed:
        dest = site_file(name)
        if dest.exists():
            if not dest.is_file():
                raise RuntimeError(f"Expected a regular file at {name}")
            saved = backup / name
            saved.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(dest, saved)
    previous_build = []
    touched = []
    service_attempted = False
    try:
        for name in (".next", "node_modules"):
            dest = site_file(name)
            if dest.exists():
                dest.rename(backup / name)
            previous_build.append(name)
        for name in changed:
            dest = site_file(name)
            if name in managed:
                replace_file(dest, stage / name)
            else:
                dest.unlink(missing_ok=True)
            touched.append(name)
        env = {**os.environ, **OPTIONS, "NEXT_TELEMETRY_DISABLED": "1"}
        subprocess.run(["npm", "ci", "--omit=dev", "--no-audit", "--no-fund"], env=env, stdin=subprocess.DEVNULL, check=True)
        print("npm ci completed.")
        (compiled / ".next").rename(site_file(".next"))
        if not (ROOT / ".next/BUILD_ID").is_file():
            raise RuntimeError("Build is missing .next/BUILD_ID")
        print("prebuilt Next.js build installed.")
        action = "restart" if was_active else "start"
        service_attempted = True
        control(action)
        time.sleep(4)
        if systemctl("show", "-p", "ActiveState", "--value") != "active":
            raise RuntimeError("Service did not stay active after startup")
        print(f"systemctl {action} completed; service active.")
        next_state = work / "current.json"
        next_state.write_text(json.dumps({"revision": revision, "files": managed, "job": job}))
        next_state.replace(state_file)
    except BaseException:
        for name in reversed(touched):
            dest = site_file(name)
            if (backup / name).is_file():
                replace_file(dest, backup / name)
            else:
                dest.unlink(missing_ok=True)
        for name in reversed(previous_build):
            dest = site_file(name)
            if dest.is_dir():
                shutil.rmtree(dest)
            if (backup / name).exists():
                (backup / name).rename(dest)
        if was_active and service_attempted:
            control("restart")
        print("Previous project files restored.", file=sys.stderr)
        raise
    # Only private temporary files created by this successful invocation are removed.
    shutil.rmtree(stage)
    shutil.rmtree(backup)
    compiled.rmdir()
    (work / "site.tgz").unlink()
    (work / "build.tgz").unlink()
    (work / "activate.py").unlink()
    work.rmdir()


if __name__ == "__main__":
    with (STATE / "release.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        main()
