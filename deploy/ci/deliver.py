"""Send a tested image group, or activate the completed run. No registry or SSH key."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import urllib.parse
import urllib.request

env = os.environ
host = env["DEPLOY_HOST"]
if not re.fullmatch(r"[a-zA-Z0-9.-]+", host):
    raise SystemExit("Configure ELEARNING_HOST")
base = "https://" + host
curl = ["curl", "--silent", "--show-error", "--fail-with-body", "--connect-timeout", "20"]
if env.get("DEPLOY_IP"):
    curl.extend(["--resolve", host + ":443:" + env["DEPLOY_IP"]])


def tree(path):
    return subprocess.check_output(["git", "rev-parse", "HEAD:" + path], text=True).strip()


def package(group, file):
    names = {"apis": ["node", "spring", "migrate"], "frontend": ["frontend"], "python": ["python"]}
    tags = []
    for name in names[group]:
        tag = f"elearning-{name}:gha-{env['GITHUB_RUN_ID']}-{env['GITHUB_RUN_ATTEMPT']}"
        subprocess.run(["docker", "tag", f"elearning-{name}:ci", tag], check=True)
        tags.append(tag)
    with file.open("wb") as output, subprocess.Popen(
        ["docker", "save", *tags], stdout=subprocess.PIPE
    ) as export:
        subprocess.run(["gzip", "-1"], stdin=export.stdout, stdout=output, check=True)
        if export.wait():
            raise SystemExit("Image export failed")


def deliver(group):
    path = Path(env["RUNNER_TEMP"]) / (group + ".bin")
    if group in ("plan", "activate"):
        schema = [tree("node-service/prisma/migrations"), tree("spring-service/src/main/resources/db/migration")]
        path.write_text(json.dumps(schema))
    else:
        package(group, path)
    with path.open("rb") as stream:
        digest = hashlib.file_digest(stream, "sha256").hexdigest()
    audience = f"{base}/_release/{group}/{digest}"
    url = env["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&" + urllib.parse.urlencode({"audience": audience})
    request = urllib.request.Request(url, headers={
        "Authorization": "bearer " + env["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]
    })
    with urllib.request.urlopen(request, timeout=20) as response:
        oidc = json.load(response)["value"]
    # Read the bearer header over stdin. Keep it out of command lines, logs and files.
    headers = f"Authorization: Bearer {oidc}\nX-Archive-SHA256: {digest}\n"
    response = subprocess.run(curl + ["--max-time", "1100", "-H", "@-", "-X", "POST",
                                      "--upload-file", str(path), base + "/_release/" + group],
                              input=headers.encode(), stdout=subprocess.PIPE)
    message = response.stdout.decode().strip()
    if response.returncode:
        raise SystemExit(f"Release request failed ({response.returncode}): {message[:300]}")
    print(message)
    if group == "plan":
        if message not in ("production", "production-migrations"):
            raise SystemExit("Invalid release plan")
        with open(env["GITHUB_OUTPUT"], "a") as output:
            print(f"target={message}", file=output)
        with open(env["GITHUB_STEP_SUMMARY"], "a") as summary:
            print(f"### Release to {message}\nCommit `{env['GITHUB_SHA']}`\n", file=summary)
            for name, revision in zip(("Prisma", "Flyway"), schema):
                print(f"- {name} tree `{revision}`", file=summary)
            if message == "production-migrations":
                print("\nReview pending SQL and compatibility with the running app before approving.", file=summary)
    if group == "activate":
        for route in ["/auth", "/node/api/health", "/spring/api/health", "/node/api/v1/courses/public"]:
            subprocess.run(curl + ["--max-time", "20", "-o", "/dev/null", base + route], check=True)
            print("Healthy", route)


if __name__ == "__main__":
    deliver(sys.argv[1])
