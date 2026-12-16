"""Publish the verified static export to the document root served by the project domain."""
import hashlib
import json
import os
import posixpath
import re
import stat
import sys
import tempfile
import time
import uuid
from pathlib import Path, PurePosixPath
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import urlopen

import paramiko

DOMAIN = "pedagog-expert.ru"
HOST = "212.193.186.25"
MANIFEST = "pedagog-release.json"


def public(path):
    with urlopen(f"https://{DOMAIN}/{path}", timeout=12) as response:
        url = urlsplit(response.geturl())
        if url.scheme != "https" or url.netloc != DOMAIN:
            raise ValueError("Unexpected HTTPS destination")
        return response.read(8_000_000)


def info(sftp, path):
    try:
        return sftp.lstat(path)
    except FileNotFoundError:
        return None


def safe_name(name):
    if name == ".htaccess":
        return True
    p = PurePosixPath(name)
    return bool(name) and not p.is_absolute() and str(p) == name and all(
        re.fullmatch(r"[A-Za-z0-9_.@~\[\]-]+", part) and not part.startswith(".")
        for part in p.parts
    )


def locate(sftp):
    home = sftp.normalize(".")
    explicit = os.environ.get("SFTP_REMOTE_DIR", "").strip()
    if explicit and (not explicit.startswith("/") or ".." in PurePosixPath(explicit).parts):
        raise ValueError("SFTP_REMOTE_DIR must be an absolute site directory")
    user = os.environ["SFTP_USERNAME"]
    options = [home, "www", "public_html", "httpdocs", "htdocs", "wwwroot", "web", DOMAIN,
               f"www/{DOMAIN}", f"www/{DOMAIN}/public_html", f"domains/{DOMAIN}/public_html",
               f"/var/www/{DOMAIN}", f"/var/www/{DOMAIN}/public_html", f"/srv/www/{DOMAIN}", "/var/www/html"]
    if re.fullmatch(r"[A-Za-z0-9_-]+", user):
        options.append(f"/var/www/{user}/data/www/{DOMAIN}")
    roots = set()
    for candidate in ([explicit] if explicit else options):
        try:
            resolved = sftp.normalize(candidate)
            if stat.S_ISDIR(sftp.stat(resolved).st_mode):
                roots.add(resolved)
        except (FileNotFoundError, PermissionError):
            continue
    print("SFTP starting directory:", home, flush=True)
    for root in sorted(roots):
        print("Accessible candidate:", root, flush=True)
    webdirs = {r for r in roots if PurePosixPath(r).name in ("public_html", "httpdocs", "htdocs", "wwwroot") or r == "/var/www/html"}
    domain_dirs = {r for r in roots if DOMAIN in PurePosixPath(r).parts}
    for root in sorted(roots):
        # A generic hosting directory may belong to another site. First check its
        # existing published revision without writing anything to that directory.
        named = DOMAIN in PurePosixPath(root).parts
        if not (explicit or named or (not domain_dirs and webdirs == {root})):
            try:
                with sftp.open(posixpath.join(root, "deployment-revision.txt"), "rb") as f:
                    existing = f.read(128).strip()
                if not re.fullmatch(rb"[0-9a-f]{40}", existing) or public("deployment-revision.txt").strip() != existing:
                    continue
            except (OSError, ValueError):
                continue
        # Test exactly what the HTTPS vhost serves before replacing any page.
        nonce = uuid.uuid4().hex
        check = f"pedagog-verify-{nonce}.txt"
        remote = posixpath.join(root, check)
        try:
            with sftp.open(remote, "wx") as f:
                f.write(nonce.encode())
        except OSError:
            continue
        try:
            if public(check) == nonce.encode():
                return root
        except (OSError, ValueError):
            pass
        finally:
            sftp.remove(remote)
    raise RuntimeError("Could not confirm the HTTPS document root. Use the SFTP listing to set SFTP_REMOTE_DIR or configure the web server.")


def ensure_directory(sftp, root, parent, seen):
    path = root
    for part in PurePosixPath(parent).parts:
        path = posixpath.join(path, part)
        if path not in seen:
            entry = info(sftp, path)
            if entry is None:
                sftp.mkdir(path, mode=0o755)
            elif not stat.S_ISDIR(entry.st_mode):
                raise ValueError("A site directory is a link or a non-directory")
            seen.add(path)


def atomic_upload(sftp, source, target, suffix):
    tmp = f"{target}.upload-{suffix}"
    try:
        sftp.put(str(source), tmp, confirm=True)
        sftp.chmod(tmp, 0o644)
        sftp.posix_rename(tmp, target)
    finally:
        if info(sftp, tmp) is not None:
            sftp.remove(tmp)


def smoke(sha):
    if public("deployment-revision.txt").strip() != sha.encode():
        raise RuntimeError("HTTPS revision does not match")
    for page in ("", "programmy/", "programmy/pp-vospitatel-doshkolnogo-uchrezhdeniya/"):
        html = public(page).decode("utf-8")
        if not re.search(r'<meta[^>]+name="robots"[^>]+content="[^"]*noindex', html, re.I):
            raise RuntimeError("Page missing noindex: " + page)
    if not re.search(rb"(?m)^Disallow:\s*/\s*$", public("robots.txt")):
        raise RuntimeError("robots.txt is open")
    for path in ("api/lead", "preview/blog/pk-ili-perepodgotovka"):
        try:
            public(path)
        except HTTPError as error:
            if error.code in (403, 404, 405, 410, 503):
                continue
            raise
        raise RuntimeError("Unexpected public endpoint: " + path)


def publish(sftp, folder):
    sha = os.environ["GITHUB_SHA"]
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or (folder / "deployment-revision.txt").read_text().strip() != sha:
        raise ValueError("Static export does not match this revision")
    root = locate(sftp)
    local = {p.relative_to(folder).as_posix(): p for p in folder.rglob("*") if p.is_file()}
    if not all(safe_name(name) for name in local):
        raise ValueError("Unexpected file in the static export")
    manifest_path = posixpath.join(root, MANIFEST)
    existing = info(sftp, manifest_path)
    previous = {}
    if existing is not None:
        if not stat.S_ISREG(existing.st_mode) or existing.st_size > 4_000_000:
            raise ValueError("Unexpected prior release manifest")
        with sftp.open(manifest_path, "rb") as f:
            record = json.load(f)
        if record.get("site") != DOMAIN or not isinstance(record.get("files"), dict):
            raise ValueError("Manifest belongs to a different site")
        previous = record["files"]
        if not all(safe_name(k) and re.fullmatch(r"[0-9a-f]{64}", v) for k,v in previous.items()):
            raise ValueError("Invalid prior release manifest")
    hashes = {n: hashlib.sha256(p.read_bytes()).hexdigest() for n,p in local.items()}
    order = sorted(local, key=lambda n: (n == "deployment-revision.txt", n.endswith(".html"), n))
    seen = set()
    changes = []
    suffix = uuid.uuid4().hex
    with tempfile.TemporaryDirectory() as temp:
        backup = Path(temp)

        def snapshot(name):
            target = posixpath.join(root, name)
            entry = info(sftp, target)
            saved = None
            if entry is not None:
                if not stat.S_ISREG(entry.st_mode):
                    raise ValueError("Refusing to replace a link or directory: "+name)
                saved = backup / name
                saved.parent.mkdir(parents=True, exist_ok=True)
                sftp.get(target, str(saved))
            return target, saved

        try:
            for name in order:
                ensure_directory(sftp, root, str(PurePosixPath(name).parent), seen)
                target, saved = snapshot(name)
                if name == ".htaccess" and saved and not saved.read_bytes().startswith(b"# pedagog-expert.ru static release\n"):
                    hashes.pop(name, None)  # The existing server configuration belongs to the host.
                    continue
                if saved and hashlib.sha256(saved.read_bytes()).hexdigest() == hashes[name]:
                    continue
                atomic_upload(sftp, local[name], target, suffix)
                changes.append((target, saved))
            for name in sorted(previous.keys() - local.keys()):
                if name.startswith("_next/static/"):
                    continue  # Previous clients may still use their immutable chunks.
                ensure_directory(sftp, root, str(PurePosixPath(name).parent), seen)
                target, saved = snapshot(name)
                if saved and hashlib.sha256(saved.read_bytes()).hexdigest() == previous[name]:
                    sftp.remove(target)
                    changes.append((target, saved))
            remainder = {k:v for k,v in previous.items() if k.startswith("_next/static/") and k not in hashes}
            new_manifest = backup / ".new-manifest"
            new_manifest.write_text(json.dumps({"site":DOMAIN, "revision":sha, "files":{**remainder, **hashes}}), encoding="utf-8")
            target, saved = snapshot(MANIFEST)
            atomic_upload(sftp, new_manifest, target, suffix)
            changes.append((target, saved))
            for attempt in range(3):
                try:
                    smoke(sha)
                    break
                except (OSError, ValueError, RuntimeError):
                    if attempt == 2:
                        raise
                    time.sleep(5)
        except Exception:
            for target, saved in reversed(changes):
                if saved is None:
                    sftp.remove(target)
                else:
                    atomic_upload(sftp, saved, target, suffix)
            raise
    print("SFTP release and HTTPS checks passed:", sha, flush=True)


if __name__ == "__main__":
    with paramiko.SSHClient() as client:
        client.load_host_keys(os.environ["SFTP_KNOWN_HOSTS"])
        client.connect(HOST, port=22, username=os.environ["SFTP_USERNAME"], password=os.environ["SFTP_PASSWORD"],
                       look_for_keys=False, allow_agent=False, timeout=15, auth_timeout=15, banner_timeout=15)
        with client.open_sftp() as sftp:
            publish(sftp, Path(sys.argv[1]).resolve())
