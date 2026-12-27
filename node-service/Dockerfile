FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./

FROM base AS dependencies
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY prisma.config.ts ./
COPY prisma/ ./prisma/

FROM dependencies AS migrate
ENV NODE_ENV=production
USER node
CMD ["./node_modules/.bin/prisma", "migrate", "deploy"]

FROM dependencies AS build
COPY tsconfig*.json nest-cli.json ./
COPY src/ ./src/
RUN DATABASE_URL=mysql://build@localhost:3306/build ./node_modules/.bin/prisma generate \
    && npm run build && node --check dist/src/main.js

FROM build AS test
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
ENV TEST_FFMPEG=/usr/bin/ffmpeg
COPY test/ ./test/
CMD ["npm", "test", "--", "--runInBand"]

FROM base AS production-deps
# The Prisma client lists the migration CLI as an optional peer.
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --omit=optional --no-audit --no-fund \
    && test ! -d node_modules/prisma

FROM base AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production PORT=3000 LESSON_MEDIA_DIR=/app/storage/lesson-media
COPY --from=production-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
RUN mkdir -p /app/storage/lesson-media && chown node:node /app/storage/lesson-media
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/src/main.js"]
