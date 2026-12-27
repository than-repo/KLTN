# Phase 2 report – E-learning backend containers

**Result.** The three backend images ran together on Docker Desktop for Linux AMD64. The tests used an isolated MySQL 8.4 container and disposable accounts. The next step is a controlled Phase 3 deployment. Nothing was deployed to Azure.

**Branch** `feature/docker-containerization` • **Recovery tag** `pre-phase-2` • **Original commit** `f2d4eb4c`

See [the runbook](README.md) for reproducible commands and environment setup. No frontend code, existing development environment file, database schema or historical migration changed.

## What changed

| Milestone | Commit | Result |
| --- | --- | --- |
| Production entry point | 260a47b0 | Corrected npm start:prod to execute dist/src/main.js. |
| NestJS | db17ec26 | Multi-stage build, production configuration, shutdown hooks, health route and non-root storage. |
| Spring | d588f74f | Java 21 runtime with memory controls, health route, security logging at INFO and isolated Flyway launcher. |
| FastAPI | f87c7d43 | CPU-only runtime, headless OpenCV, pinned embedding revision, preload and authenticated health. Missing reference photos now return an explicit WebSocket error. |
| Compose | 9b98e1a5 | Local and production overrides, migration jobs, separate credentials, five example environment files and persistent volumes. |
| Verification | 0c0093de | Added repeatable database tests and HTTP, embedding and WebSocket smoke checks. |
| Runtime size | 606a8bba | Removed optional build dependencies from the NestJS runtime. Docker reported 570 MB instead of 893 MB. |

## Verified results

| Check | Observed result |
| --- | --- |
| NestJS on Node 24 | 60 suites, 788 passed, 0 skipped in the full run. The database tests require the Jest VM modules flag. |
| Spring Boot on Java 21 | 97 passed, including 22 MySQL tests. No skips or failures in the database-enabled run. |
| Fresh database | 23 Prisma migrations followed by Flyway B1 and V2–V4. A second run of both jobs found no pending changes. Checked the resulting payment enum and migration histories. |
| API integration | Registered a disposable learner with NestJS, verified cookie flags, queried the Spring wishlist with the issued JWT and received 401 for an invalid token. |
| AI integration | The compiled NestJS embedding service received 384-dimensional vectors for single and 32-item requests. Unauthenticated Python health access returned 401. |
| Proctoring | Unauthenticated WebSocket rejected. Authenticated backend client connected, ran YuNet on a blank JPEG and received the expected missing-reference response. InsightFace imports successfully. |
| Storage and restarts | A test file survived forced NestJS container replacement. The service stopped on SIGTERM and restarted healthy. FastAPI reused the named model cache after recreation. |
| Exposure | Only local loopback ports 13100 and 18080 were published. Python and MySQL stayed internal. Production-mode Swagger was off, and the configured CORS origin matched only the local frontend. |
| Packaging | All three apps ran as non-root. Checked expected environment and reference-photo paths were absent from runtime images. Checked the Prisma CLI and Jest were absent from the final Node runtime. |
| Compose | Local stack ran successfully. Production Compose syntax was checked using template files in place of VM secrets. Azure, production certificates and rootless host permissions were not exercised. |

## Resource observations

After warm-up and a batch of 32 longer inputs, Docker reported the following. Peak values are cgroup `memory.peak` readings rounded to MiB and can include file cache.

| Runtime | Local image size | Sample usage | Peak | Limit | UID |
| --- | ---: | ---: | ---: | ---: | ---: |
| NestJS | 570 MB | 129 MiB | 175 MiB | 512 MiB | 1000 |
| Spring Boot | 409 MB | 276 MiB | 278 MiB | 768 MiB | 100 |
| FastAPI | 2.48 GB | 1.074 GiB | 1,235 MiB | 1,536 MiB | 10001 |

The three services used about 1.47 GiB together at that sample. No application container reported an out-of-memory kill. MySQL used another 587 MiB locally. The Azure design places MySQL on a separate managed server. The longer batch took about 1.6 seconds locally. These are single-machine observations with Docker Desktop, not capacity guarantees for the burstable 2-vCPU, 4-GiB Azure VM.

## Remaining decisions before public use

1. Test the VM's private MySQL hostname, client TLS verification, separate migration grants and rootless volume permissions. Back up any existing database and media before deployment. Use the two migration jobs in order.
2. Confirm the public frontend origin, proxy paths, client IP handling, HTTPS cookies, request sizes, OAuth callbacks, email and sandbox payment callbacks. No real provider transactions or emails were sent.
3. Keep Python private. The browser prototype still needs an authenticated WebSocket gateway or short-lived tickets. The existing single-photo reference flow is unsuitable for multiple students. No person was enrolled or matched. Verify model-use permissions, load and memory with an authorized fixture before enabling this feature.
4. Measure CPU credits, concurrent AI requests, file uploads and connection pools on Azure. Keep one instance of each service until job coordination and resource usage are verified. Do not infer that parallel face verification fits from the embedding measurements.
5. The local branch and recovery tag have not been pushed or merged. Review the diff with `git diff pre-phase-2..HEAD`. Keep the feature branch and use `git switch master` to return to the original tracked code with a clean working tree. Git cannot restore runtime data or secrets.
