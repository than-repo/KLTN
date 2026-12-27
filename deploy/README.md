# E-learning deployment

## Ship a change

1. Start a branch from the latest `master`. Test the change locally, push the branch and open a pull request targeting `master`. Describe any migration, configuration or VM changes for the reviewer.
2. Wait for the three [GitHub Actions checks](../.github/workflows/elearning.yml). Pull requests only build and test. Resolve failures on the same branch.
3. Have the **repository owner** merge the approved PR. Only pushes to `master` by the owner trigger production delivery, including direct pushes. A teammate's merge can update `master` without updating the site.
4. Follow the [Actions run](https://github.com/than-repo/KLTN/actions/workflows/elearning.yml). If the deploy job waits for `production-migrations`, follow [Database changes](#database-changes). Verify the changed feature on [the production site](https://elearning.homeip.vn/) after deployment succeeds.

### What runs in CI

| Job group | Workflow checks and [build script](ci/build.sh) |
| --- | --- |
| `apis` | Rollback tests in the workflow, isolated MySQL 8.4, Prisma then Flyway, NestJS and Spring test suites, API container health |
| `frontend` | Next.js image build, container health and rendered sign-in page |
| `python` | FastAPI image build, container health and WebSocket smoke test with embedding preload disabled |

On an eligible push each job [transfers its images](ci/deliver.py) directly to Azure over HTTPS. The [VM receiver](release/receiver.py) verifies the GitHub identity, archive digest and image revision. Activation requires all three groups from the same run attempt, the current `master` commit and approved migration trees. A successful upload alone does not change the running site.

The [rollout script](release/rollout.sh) starts the backends and frontend from locally loaded images and probes the site through Nginx. GitHub Actions then checks public routes. No registry login or VM SSH key is needed for this workflow.

## Operator guide

The rootless deployment account runs Compose in `/srv/elearning`. GitHub Actions delivers application images. Changes to the VM's Compose files, [systemd service](release/elearning-release.service), [receiver](release/receiver.py), rollout script, [Nginx release route](release/nginx-location.conf) or secrets require a separate operator update. Coordinate these changes before merging a dependent release.

| Service | Local Compose host | VM host | Container port |
| --- | --- | --- | --- |
| Next.js | Run separately with npm | 127.0.0.1:3001 | 3001 |
| NestJS | 127.0.0.1:13100 | 127.0.0.1:3000 | 3000 |
| Spring Boot | 127.0.0.1:18080 | 127.0.0.1:8080 | 8080 |
| FastAPI | Private | Private | 8000 |
| MySQL | Private test database | Private database connection | 3306 |

- The backend project `elearning` uses [compose.yml](compose.yml) and [compose.production.yml](compose.production.yml). The separate `elearning-web` project uses [compose.frontend.yml](compose.frontend.yml). Keep explicit image references for all five images in `images.env`. The `:local` fallback tags are for development only.
- Set the GitHub repository variable `ELEARNING_HOST` to the public hostname without a scheme. The optional `ELEARNING_IP` overrides DNS for the delivery client. Keep the VM's `SITE_HOST` consistent with the public hostname. Nginx routes `/` to Next.js and strips `/node` and `/spring` for the APIs. Keep the release receiver on loopback and the database and Python service private.
- Use the [environment templates](env/) for the five files under `secrets/` on the VM. Remove the `.example` suffix, replace placeholders and restrict directory and file modes to `0700` and `0600`. Keep secrets outside Git. Use `docker compose config -q` to validate without printing credentials.
- NestJS and Spring share a random `JWT_SECRET` of at least 32 bytes. NestJS and Python share a separate `AI_SERVICE_API_KEY`. Keep the AI key out of client code. Use the HTTPS frontend origin and registered Google and payment callback URLs. Keep payments in sandbox and Spring mail disabled until configured.
- Use separate application and migration accounts. URL-encode Prisma credentials, mount the CA bundle at `certs/mysql-ca.pem` for NestJS and Prisma, and verify the JDBC server identity with the JVM trust store. Back up MySQL and the lesson-media volume separately.

### Database changes

After all images arrive, the `plan` job compares the Prisma and Flyway directory IDs with the last approved pair on the VM. This detects pending changes across multiple merges. The comparison covers versioned files only. It cannot detect manual edits to the live database.

- **Unchanged** releases use the `production` environment and deploy automatically.
- **Changed** releases wait for the owner in `production-migrations`. Open the run summary, check the commit and review all pending SQL in [Prisma](../node-service/prisma/migrations) and [Flyway](../spring-service/src/main/resources/db/migration). Use **Review deployments**, select **production-migrations**, then **Approve and deploy** or reject the release.

Use new migration files for changes. Only approve migrations compatible with both the running and previous application versions. The site can still receive writes during the backup and migration. Schedule maintenance separately for incompatible changes or backfills requiring a write pause.

The receiver checks the signed GitHub environment, reviewer policy, current branch head, migration trees and staged image revisions. Under the rollout lock, [migrate.sh](release/migrate.sh) checks the database targets, takes a private InnoDB snapshot with `mysqldump`, verifies its compression, table count, migration histories and checksum, then runs only changed jobs from the staged images. Prisma runs first when both change. On success it checks migration histories and atomically replaces `release/approved-schema` before starting the new containers.

#### Operator prerequisites

- Restrict both environments to the `master` branch. Configure `production-migrations` with the repository owner as the only required reviewer. Allow the owner to review their own pushes and disable administrator bypass. The VM must be able to read the public repository's Git trees and environment rules through the GitHub API.
- Install `receiver.py`, `rollout.sh` and `migrate.sh` together in `/srv/elearning/release` before enabling the new workflow. Restart the deployment user's `elearning-release.service`. Keep `images.env`, `release/approved-schema`, the deployment state and secrets intact.
- The deploy user needs the MySQL 8 client, gzip, Python, Docker Compose and private access to `secrets/mysql-app.cnf`. Keep `backups/` owner-only. Backups and private migration logs remain on the VM in timestamped directories. Monitor free space and retain separate off-VM recovery copies. The logical backup covers application tables, including both migration histories. It does not back up media or server accounts.

### Recovery

- A failed backup blocks migrations. Verify disk space and the database client settings before retrying. A backup ending in `.partial` is incomplete.
- If `release/migration-incomplete` exists, deployment stops. Its contents point to the backup directory. Check the private job logs, both migration histories and actual tables before retrying. MySQL can partially commit DDL. Have the operator resolve the partial migration and verify data before clearing the marker. Never edit the approved IDs just to unblock a release.
- For a transient failure, re-run **all jobs** on the current eligible `master` commit. Mixing artifacts from different attempts prevents activation.
- If container startup or the internal HTTPS checks fail, the rollout script attempts to restore the previous images. Check the job result and the release service journal to confirm recovery.
- If only the external checks fail, the new release may already be live. Check `images.env`, the running containers and public routes before retrying. Preserve `release/previous.env` for rollback. Restoring images does not restore database rows, secrets or volumes.

## Local verification from PowerShell

Run from the repository root with Docker Desktop in Linux container mode and Compose v2. Use a new project name for each disposable test database. Run the commands in one shell, stopping on any non-zero exit. Keep the same keys for the duration of that shell. Local mail, payments, Cloudinary and OAuth use dummy values. Never substitute live secrets or a real database in this test stack.

```powershell
$project = 'kltn-test-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$env:TEST_JWT_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$env:TEST_AI_SERVICE_API_KEY = [guid]::NewGuid().ToString('N')
$dc = @('compose','-p',$project,'-f','deploy/compose.yml','-f','deploy/compose.local.yml')
docker @dc --profile migrate config -q
docker @dc build node-service spring-service py-service prisma
docker @dc up -d --wait mysql
docker @dc run --rm --no-deps prisma
docker @dc run --rm --no-deps flyway
```

The Flyway job uses the Spring image. Repeat the last two commands to verify there are no pending migrations. The supplied MySQL initialization SQL runs only on first creation of the local database volume. The local runtime account has SELECT, INSERT, UPDATE and DELETE. A different local account runs migrations.

Run the full Node and Java suites before starting the APIs. The [test script](local/test-database.ps1) writes fixtures into the disposable database and shares its network namespace for tests that require loopback. It sets the Jest VM modules flag and supplies the database credentials to the Spring test container. Maven runs the tests once when that container starts and may need Maven Central access.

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

## Runtime notes

- Keep one replica of each service until background job coordination and resource use have been verified. An unhealthy container needs investigation even with a restart policy.
- Preserve the lesson-media volume, including staging, library and uploads. The model-cache volume stores downloaded models. Initial model downloads require outbound access.
- FastAPI health checks require a bearer key. Face verification supports one authorized reference photo and requires InsightFace weights. Keep the reference file outside the build context. Browser access to the private WebSocket service still requires an authenticated gateway or short-lived tickets.
- Keep production Swagger disabled. Check proxy upload limits and timeouts for large lesson media.
