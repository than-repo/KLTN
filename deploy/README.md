# E-learning deployment

## Production releases

`master` is the production branch. Start features from the latest `master`, push the feature branch and open a pull request targeting `master`. Pull requests run the build and test jobs only. Have the repository owner merge after the checks pass. Owner pushes to `master`, including direct pushes, automatically deploy to Azure. Other actors can run CI but cannot deploy.

The [workflow](../.github/workflows/elearning.yml) and the VM [receiver](release/receiver.py) both enforce this policy. The receiver is installed separately on the VM. It verifies the signed GitHub identity, archive digests, current branch head and migration trees. Deployment scripts and Compose definitions on the VM require separate operator updates. Production database migrations remain manual.

Follow the [Actions run](https://github.com/than-repo/KLTN/actions/workflows/elearning.yml) through the deploy job. For a transient failure, re-run **all jobs** on the current master commit so all three image groups share the same run attempt. Check the VM's active tags if the external probe fails. The rollback script retains the previous images and attempts recovery on a failed container start or internal health check.

## Phase 2 – Running the backends

Run commands from the repository root. Use Docker Desktop with Linux AMD64 containers and Compose v2. The three services use different build contexts. Never build the parent KLTN directory.

| Service | Runtime | Local host | VM host | Container |
| --- | --- | --- | --- | --- |
| node-service | Node 24, NestJS, Prisma | 127.0.0.1:13100 | 127.0.0.1:3000 | 3000 |
| spring-service | Java 21, Spring Boot | 127.0.0.1:18080 | 127.0.0.1:8080 | 8080 |
| py-service | Python 3.11, CPU PyTorch, FastAPI | private | private | 8000 |
| mysql | local MySQL 8.4 | private | Azure MySQL over the private network | 3306 |

The host Nginx proxy and public DNS are Phase 3 work. Existing npm development commands, Maven, and the local development database in node-service/docker-compose.yml remain independent.

## Local verification from PowerShell

Use a new project name for each disposable test database. Run the commands in one shell, stopping on any non-zero exit. Keep the same keys for the duration of that shell. Local mail, payments, Cloudinary and OAuth use dummy values. Never substitute live secrets or a real database in this test stack.

```powershell
$project = 'kltn-phase2-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$env:PHASE2_TEST_KEY = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:PHASE2_AI_KEY = [guid]::NewGuid().ToString('N')
$dc = @('compose','-p',$project,'-f','deploy/compose.yml','-f','deploy/compose.local.yml')
docker @dc --profile migrate config -q
docker @dc build node-service spring-service py-service prisma
docker @dc up -d --wait mysql
docker @dc run --rm --no-deps prisma
docker @dc run --rm --no-deps flyway
```

The Flyway job uses the Spring image. Repeat the last two commands to verify there are no pending migrations. The supplied MySQL initialization SQL runs only on first creation of the local database volume. The local runtime account has SELECT, INSERT, UPDATE and DELETE. A different local account runs migrations.

For the full Node and Java suites run the following before starting the APIs. This script writes test fixtures into the disposable database. It shares the database container's network namespace for tests that require loopback. Java may need Maven Central access. The Node suites require the VM modules flag with real MySQL.

```powershell
./deploy/local/test-database.ps1 -Project $project
```

Start the services and check them after they become healthy. The initial model download requires outbound internet access. The smoke check creates a disposable learner and calls Spring with a JWT issued by NestJS. It invokes the compiled NestJS embedding service inside its container. The WebSocket test sends a synthetic blank JPEG.

```powershell
docker @dc up -d --no-build --wait --wait-timeout 360
docker @dc ps
Get-Content -Raw deploy/local/smoke.cjs | docker @dc exec -T node-service node -
Get-Content -Raw deploy/local/ws-smoke.py | docker @dc exec -T py-service python -
docker @dc stats --no-stream
```

If anything fails, use `docker @dc logs --tail 60 SERVICE` for the affected service. Protect log output. Remove only this disposable stack with `docker @dc down`. Named volumes remain available. Add `--volumes` only if you intend to discard this project's test database, lesson media and model cache.

## VM preparation for Phase 3

Use the rootless deploy account. Supply tested Linux AMD64 images via a registry or image transfer. Put compose.yml and compose.production.yml together in /srv/elearning. The production override has no builds and no MySQL container. Use explicit immutable image references in a private image environment file. The variables are NODE_IMAGE, SPRING_IMAGE, PYTHON_IMAGE and PRISMA_IMAGE. The Flyway job shares SPRING_IMAGE. Local fallback tags are for testing only.

1. Prepare secrets/ with directory permissions 0700. Copy the five env templates into that directory without the .example suffix. Set mode 0600, replace placeholders, and keep them outside Git. Never run Compose config without -q when using real secrets. Compose injects variables into containers and users with Docker control can inspect them.
2. Give the two APIs a matching, newly generated JWT_SECRET of at least 32 bytes. Give NestJS and Python a different shared random AI_SERVICE_API_KEY. Use the real frontend origin without a trailing slash. The current token validators do not enforce issuer and audience. Existing cookies require same-site HTTPS routing.
3. Use the Azure MySQL FQDN and a restricted application account for both APIs. Keep migration credentials separate. Use a URL-encoded username and password for Prisma. Quote literal special characters appropriately in env files. Supply a readable CA bundle at certs/mysql-ca.pem and verify both Node and Prisma CLI TLS from the VM. The JDBC URL requires identity verification against the JVM trust store. The existing mysql-app.cnf is separate from these settings.
4. Configure Google OAuth, Cloudinary, SMTP and sandbox payment settings. The examples assume the reverse proxy strips /node and /spring. Register the final Google and VNPay return URLs and the VNPay IPN path /node/api/v1/payments/vnpay/ipn with their providers. Configure the SePay IPN in its dashboard. Keep Spring mail disabled until configured. Do not expose database or AI ports. Configure trusted client IP handling at the proxy before public use.
5. Verify routing, database backups and migration permissions before running the following on the VM. These commands are for Phase 3. Stop on failure. Take a database backup before any upgrade. Do not use migrate dev, reset or db push against a deployed database.

```bash
set -e
cd /srv/elearning
dc() { docker compose --env-file images.env -p elearning -f compose.yml -f compose.production.yml "$@"; }
dc --profile migrate config -q
dc --profile migrate pull
dc run --rm --no-deps prisma
dc run --rm --no-deps flyway
dc up -d --no-build --wait --wait-timeout 360
dc ps
```

Prisma creates the initial tables, including the Flyway history table and wishlist constraints. Flyway B1 checks those constraints and requires permission to create temporary tables. V2–V4 add payment methods and checkout idempotency. Never start both migration jobs concurrently. The Spring runtime disables automatic Flyway and Hibernate schema changes. The migration launcher starts no HTTP server or scheduler.

## Operations

- Keep one replica of each service. Use the VM's existing Docker network configuration and private Azure database routing. No new Azure inbound rules are required.
- NestJS and Spring expose GET /api/health. FastAPI requires a bearer key even on GET /health. These probes check application liveness. Docker restart policies act on exited containers. An unhealthy status alone needs investigation.
- The lesson-media volume includes .staging, library and uploads. Back it up independently of MySQL. Existing media must be transferred separately. The model-cache volume stores AI artifacts. Pin the model revision and allow outbound access to Hugging Face on the first start. After verifying the full cache, offline operation can be tested with HF_HUB_OFFLINE=1.
- FastAPI loads the embedding model before accepting traffic. Face detection uses the tracked YuNet ONNX file. Face verification remains a single-reference demo. It requires an authorized photo mounted read-only at FACE_REFERENCE_PATH and compatible InsightFace model weights. Without the photo, verify_face returns a configuration error. No reference photo or private key belongs in a build context. Browser access still requires a separately authenticated gateway or ticket design. Never place the AI key in frontend JavaScript.
- The NestJS runtime runs compiled JavaScript directly. Development retains Swagger. Production Swagger defaults off. Keep SWAGGER_ENABLED unset on the VM. Allow for large media uploads and appropriate timeouts when configuring the proxy.
- To roll back a release, restore the previous compatible image references and recreate services. Git history cannot restore database rows, volumes or secrets. Check schema compatibility before a rollback and use tested backups when needed.
