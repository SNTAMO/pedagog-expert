"""Run a deployment step with credentials from the repository's SFTP_ENV secret."""
import os
import sys


def credentials(environ):
    raw = environ.get("SFTP_ENV", "").lstrip("\ufeff")
    fields = {"SFTP_USERNAME": "", "SFTP_PASSWORD": ""}
    if raw:
        seen = set()
        for row in raw.split("\n"):
            row = row.removesuffix("\r")
            if not row.strip() or row.startswith("#"):
                continue
            key, sep, value = row.partition("=")
            if sep != "=" or key not in fields or key in seen or "\x00" in value:
                raise ValueError("Expected two lines: SFTP_USERNAME=... and SFTP_PASSWORD=...")
            fields[key] = value
            seen.add(key)
    else:
        fields = {key: environ.get(key, "") for key in fields}
    if not all(fields.values()):
        raise ValueError("Missing SFTP_ENV. Add the two login lines to the repository's Actions secret.")
    return fields


if __name__ == "__main__":
    try:
        login = credentials(os.environ)
    except ValueError as error:
        sys.exit(str(error))
    for value in login.values():
        print("::add-mask::" + value.replace("%", "%25").replace("\r","%0D").replace("\n","%0A"), flush=True)
    env = {**os.environ, **login}
    env.pop("SFTP_ENV", None)
    os.execvpe(sys.argv[1], sys.argv[1:], env)
