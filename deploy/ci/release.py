"""Send the tested digests with a short-lived GitHub Actions identity."""
import hashlib
import json
import os
import re
import subprocess
import urllib.parse
import urllib.request

env = os.environ
host = env["DEPLOY_HOST"]
if not re.fullmatch(r"[a-zA-Z0-9.-]+", host):
    raise SystemExit("Configure the ELEARNING_HOST repository variable")

images = json.loads(env["DIGESTS"])
if set(images) != {"frontend", "python", "spring", "node", "migrate"} or not all(
    re.fullmatch(r"sha256:[0-9a-f]{64}", d) for d in images.values()
):
    raise SystemExit("Incomplete image digests")

def tree(path):
    return subprocess.check_output(["git", "rev-parse", "HEAD:" + path], text=True).strip()

manifest = json.dumps({
    "sha": env["GITHUB_SHA"],
    "images": images,
    "schema": [tree("node-service/prisma/migrations"), tree("spring-service/src/main/resources/db/migration")],
}, sort_keys=True)
audience = "https://" + host + "/_release/" + hashlib.sha256(manifest.encode()).hexdigest()
url = env["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&" + urllib.parse.urlencode({"audience": audience})
request = urllib.request.Request(url, headers={
    "Authorization": "bearer " + env["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]
})
with urllib.request.urlopen(request, timeout=20) as response:
    oidc = json.load(response)["value"]

# Keep both short-lived tokens off command lines, disk and the action log.
payload = json.dumps({"manifest": manifest, "identity": oidc, "registry": env["GH_TOKEN"]})
curl = ["curl", "--silent", "--show-error", "--fail-with-body", "--connect-timeout", "15"]
if env.get("DEPLOY_IP"):
    curl.extend(["--resolve", host + ":443:" + env["DEPLOY_IP"]])
base = "https://" + host
subprocess.run(curl + ["--max-time", "1100", "-H", "Content-Type: application/json",
                       "--data-binary", "@-", base + "/_release"], input=payload.encode(), check=True)
for path in ["/auth", "/node/api/health", "/spring/api/health", "/node/api/v1/courses/public"]:
    subprocess.run(curl + ["--max-time", "20", "-o", "/dev/null", base + path], check=True)
    print("Healthy", path)
