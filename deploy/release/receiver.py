"""Authenticate GitHub-hosted builds before accepting any image data."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import tempfile
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

import jwt

ISSUER = "https://token.actions.githubusercontent.com"
KEYS = jwt.PyJWKClient(ISSUER + "/.well-known/jwks", timeout=10)
REPO = "than-repo/KLTN"
BRANCH = "feature/docker-containerization"
REF = "refs/heads/" + BRANCH
HOST = os.environ["SITE_HOST"]
STATE = Path("release")
GROUPS = {"apis": ["node", "spring", "migrate"], "frontend": ["frontend"], "python": ["python"]}
SERVICES = {"node": "NODE", "spring": "SPRING", "python": "PYTHON",
            "migrate": "PRISMA", "frontend": "FRONTEND"}


def authorize(token, group, digest):
    audience = f"https://{HOST}/_release/{group}/{digest}"
    key = KEYS.get_signing_key_from_jwt(token)
    claims = jwt.decode(token, key.key, algorithms=["RS256"], issuer=ISSUER, audience=audience,
                        options={"require": ["exp", "iat", "nbf"]})
    required = {
        "repository": REPO, "repository_id": "1378075641", "repository_owner_id": "150826643",
        "actor_id": "150826643", "event_name": "push", "ref": REF,
        "workflow_ref": f"{REPO}/.github/workflows/elearning.yml@{REF}",
        "runner_environment": "github-hosted", "workflow_sha": claims["sha"],
    }
    if not all(claims.get(k) == v for k, v in required.items()):
        raise ValueError("identity")
    if not re.fullmatch(r"[0-9a-f]{40}", claims["sha"]):
        raise ValueError("commit")
    version = (int(claims["run_number"]), int(claims["run_attempt"]))
    return claims["sha"], version, f"gha-{int(claims['run_id'])}-{version[1]}"


def receive(stream, length, digest, dest):
    checksum = hashlib.sha256()
    while length:
        block = stream.read(min(1024 * 1024, length))
        if not block:
            raise ValueError("truncated body")
        dest.write(block)
        checksum.update(block)
        length -= len(block)
    if checksum.hexdigest() != digest:
        raise ValueError("digest")
    dest.seek(0)


def stage(file, group, tag, sha):
    subprocess.run(["docker", "load", "--quiet"], stdin=file, check=True, timeout=400)
    for name in GROUPS[group]:
        revision = subprocess.check_output(
            ["docker", "image", "inspect", "-f", '{{index .Config.Labels "org.opencontainers.image.revision"}}',
             f"elearning-{name}:{tag}"], text=True
        ).strip()
        if revision != sha:
            raise ValueError("revision")
    (STATE / f"{tag}.{group}").write_text(sha)
    return 200, "Staged " + group


def activate(file, sha, version, tag):
    if json.load(file) != (STATE / "approved-schema").read_text().split():
        return 409, "Database migration review required"
    for group in GROUPS:
        marker = STATE / f"{tag}.{group}"
        if not marker.exists() or marker.read_text() != sha:
            return 409, "Incomplete build. Re-run all jobs."
    # A delayed build may not replace a newer branch head.
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/git/ref/heads/{BRANCH}",
                                 headers={"User-Agent": "elearning-release"})
    with urllib.request.urlopen(req, timeout=15) as response:
        if json.load(response)["object"]["sha"] != sha:
            return 409, "Branch has moved"
    (STATE / "last-run").write_text(json.dumps(version))
    print("Releasing", sha, tag, flush=True)
    config = STATE / "candidate.env"
    config.write_text("".join(
        f"{label}_IMAGE=elearning-{name}:{tag}\n" for name, label in SERVICES.items()
    ))
    status = subprocess.run(["bash", "release/rollout.sh", str(config), sha])
    if status.returncode == 0:
        return 200, "Released " + sha
    if status.returncode == 2:
        return 502, "Release failed. Restored previous images and verified health."
    if status.returncode == 3:
        return 503, "Rollback failed. Check service health immediately."
    return 502, "Preflight failed. Check the release service journal."


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        try:
            group = self.path.removeprefix("/_release/")
            if self.path != "/_release/" + group or group not in (*GROUPS, "activate"):
                raise ValueError("route")
            length = int(self.headers["Content-Length"])
            digest = self.headers["X-Archive-SHA256"]
            if not 0 < length <= (1024 if group == "activate" else 3 * 1024**3):
                raise ValueError("length")
            if not re.fullmatch(r"[0-9a-f]{64}", digest):
                raise ValueError("digest")
            token = self.headers["Authorization"].removeprefix("Bearer ")
            sha, version, tag = authorize(token, group, digest)
        except Exception as error:
            print("Rejected request", type(error).__name__, flush=True)
            self.respond(403, "Invalid release identity or manifest")
            return
        last = STATE / "last-run"
        if last.exists() and version <= tuple(json.loads(last.read_text())):
            self.respond(409, "Stale or already attempted release")
            return
        try:
            self.connection.settimeout(60)
            with tempfile.TemporaryFile(dir=STATE) as file:
                receive(self.rfile, length, digest, file)
                if group == "activate":
                    code, message = activate(file, sha, version, tag)
                else:
                    code, message = stage(file, group, tag, sha)
        except Exception as error:
            print("Release error", type(error).__name__, flush=True)
            code, message = 502, "Check the release service journal"
        self.respond(code, message)

    def respond(self, code, message):
        self.send_response(code)
        self.send_header("Content-Type", "text/plain")
        self.end_headers()
        self.wfile.write((message + "\n").encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    # Serialize staging, activation and rollback on this single-VM target.
    HTTPServer(("127.0.0.1", 9197), Handler).serve_forever()
