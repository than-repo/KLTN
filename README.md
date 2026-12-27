# E-Learning System

An e-learning platform built as a graduation project. Learners can discover courses, enroll, and study lessons in a browser. Instructors build courses and assessments, reviewers decide which courses can be published, and administrators manage accounts and categories.

## What you can do

| Role | Main workflows |
| --- | --- |
| Guest | Browse the public catalog and course details, register, sign in, or request a password reset. |
| Learner | Save courses to a wishlist, enroll in free courses, purchase paid courses through SePay or simulation, and open lessons and resources. |
| Instructor | Create course drafts, organize sections and lessons, upload media, manage skills, author assessments, and submit courses for review. |
| Reviewer | Claim courses in assigned categories, inspect the curriculum, and approve, request changes, or reject a course. |
| Administrator | Manage user accounts and categories, assign categories to reviewers, and view platform payment history. |

The learner assessment API supports attempts, answer saving, grading, and result review. The current quiz screen has a camera precheck followed by a placeholder. The webcam streaming prototype and skill embedding service are separate integrations.

## Architecture and repository layout

| Directory | Responsibility |
| --- | --- |
| [`e-learning-fe/`](e-learning-fe/) | Next.js App Router frontend built with React, TypeScript, and Tailwind CSS. |
| [`node-service/`](node-service/) | NestJS API for authentication, courses, reviews, enrollment, learning, skills, and assessments. Uses Prisma with MySQL. |
| [`spring-service/`](spring-service/) | Spring Boot API for checkout, course promotions, payment history, wishlist, and lesson progress. Validates NestJS access tokens and uses the shared MySQL database. |
| [`py-service/`](py-service/) | FastAPI service for skill embeddings and the webcam prototype. |
| [`nginx/`](nginx/) | Local reverse proxy configurations, including routing for SePay Sandbox callbacks. |

The frontend calls NestJS for the catalog and lesson content, and Spring Boot for checkout, the wishlist, and lesson progress. Spring Boot reads published course prices directly from the shared MySQL database.

## CI/CD and deployment

Open a pull request into `master` for each change. The repository owner merges after checks pass to trigger production deployment. Changes to database migrations also require owner approval in GitHub Actions. See the [deployment guide](deploy/README.md) for local tests, release approval, backups and recovery.

## Run locally

Use Node.js 24 and npm, Docker with Compose for MySQL, and JDK 21 for the Spring service. Open a separate terminal for each application process.

### 1. Start MySQL

From the repository root, run:

```bash
docker compose -f node-service/docker-compose.yml up -d mysql
```

The Compose file exposes MySQL at `localhost:3310` and creates the `elearning_db` database. Use its local database account in your service configuration.

### 2. Start the NestJS API

Create `node-service/.development.env` with your local configuration. Set `DATABASE_URL` for the Compose database and `FRONTEND_URL=http://localhost:3001`. Configure the authentication and integration settings for your environment.

| Area | Environment variables |
| --- | --- |
| Database and origin | `DATABASE_URL`, `FRONTEND_URL` |
| Authentication | `JWT_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_MAX_AGE_MS`, `PASSWORD_SALT_ROUNDS` |
| Request throttling | `THROTTLE_TTL`, `THROTTLE_LIMIT` |
| Google OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Password reset email | `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASSWORD`, `MAIL_FROM_NAME`, `MAIL_FROM_EMAIL` |
| Skill suggestions | `PYTHON_EMBEDDING_URL`, `PYTHON_BATCH_EMBEDDING_URL`, `AI_SERVICE_API_KEY` |

On a new database, run from the repository root:

```bash
cd node-service
npm ci
npx prisma migrate deploy
npx prisma generate
npm run start:dev
```

The API defaults to port `3000`. With the API running, Swagger is available at [localhost:3000/api](http://localhost:3000/api). For a database that uses the older Prisma migration history, see the [Prisma migration recovery guide](node-service/prisma/MIGRATION_RECOVERY.md).

If `20261214000000_link_feedback_to_course_and_learner` is still pending on an existing database, stop all application instances and jobs that can change learner feedback. Back up the existing feedback and its certificate and enrollment associations before running `prisma migrate deploy`. The migration copies the feedback rows before swapping the tables. Keep writes paused until the migration succeeds and the copied course and learner IDs, ratings, comments, and timestamps match the backup. Resume with the application version that uses the course and learner IDs for feedback.

### 3. Start the frontend

Copy [`e-learning-fe/.env.example`](e-learning-fe/.env.example) to `e-learning-fe/.env.local`. The example uses the default local URLs.

```bash
cd e-learning-fe
npm ci
npm run dev
```

Open [localhost:3001](http://localhost:3001). The catalog, account, course authoring, and learning screens use the NestJS API.

### 4. Enable Spring checkout, wishlist, and lesson progress

In `spring-service/.env.spring`, set `SPRING_DATASOURCE_URL` to the same MySQL database using a JDBC URL, configure `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD`, and use the same `JWT_SECRET` as NestJS. Configure the payment settings using the [Spring application properties](spring-service/src/main/resources/application.properties).

With the shared database configured, run from `spring-service/`:

```bash
sh ./mvnw spring-boot:run
```

On Windows, use `.\mvnw.cmd spring-boot:run`. Spring Boot defaults to port `8080`. Simulated checkout runs locally. SePay Sandbox requires a reachable callback URL.

The learning page loads course content from NestJS through `NEXT_PUBLIC_API_BASE_URL`. It uses `NEXT_PUBLIC_SPRING_API_BASE_URL` to read and save lesson progress in the shared MySQL database. Run the Prisma migrations in step 2 before opening the learning page. Sign in as an enrolled learner, mark a lesson complete, and seek in a native video to verify that reopening the course restores the last lesson and video position. Embedded YouTube videos support manual completion.

To run `LearningMySqlTest`, use a disposable MySQL database with the Prisma migrations applied. Set `LEARNING_TEST_JDBC_URL`, `LEARNING_TEST_DB_USER`, and `LEARNING_TEST_DB_PASSWORD`, then run `./mvnw -Dtest=LearningMySqlTest test` from `spring-service/`. On Windows use `.\mvnw.cmd`.

To test base-price checkout against MySQL, set `CHECKOUT_TEST_JDBC_URL`, `CHECKOUT_TEST_DB_USER`, and `CHECKOUT_TEST_DB_PASSWORD` for a disposable database with the Prisma migrations applied. Run `./mvnw -Dtest=CheckoutMySqlTest test` from `spring-service/`. The test starts Spring Boot and exercises the payment endpoints without a running NestJS process.

### Optional local Nginx proxy

With NestJS and Spring running on host ports 3000 and 8080, run this in PowerShell from the repository root with Docker Desktop. Leave the terminal open and press Ctrl+C to stop the proxy.

```powershell
docker run --rm --name nginx-gateway -p 127.0.0.1:80:80 --mount "type=bind,source=$PWD/nginx/nginx.conf,target=/etc/nginx/nginx.conf,readonly" nginx:alpine
```

The [local proxy](nginx/nginx.conf) strips the service prefix. Check [NestJS health](http://localhost/node/api/health) and [Spring health](http://localhost/spring/api/health). The [SePay sandbox configuration](nginx/sepay-local.conf) also routes `/` to the frontend on port 3001. A loopback proxy alone cannot receive external callbacks.
