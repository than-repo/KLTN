FROM node:24-bookworm-slim AS build
WORKDIR /app
ARG SITE_ORIGIN
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_BASE_URL=${SITE_ORIGIN}/node/api/v1 NEXT_PUBLIC_SPRING_API_BASE_URL=${SITE_ORIGIN}/spring
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
RUN test -n "$SITE_ORIGIN" && node --test test/*.test.mjs && npm run build -- --webpack && rm -rf .next/cache
FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ARG SITE_ORIGIN
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_API_BASE_URL=${SITE_ORIGIN}/node/api/v1 NEXT_PUBLIC_SPRING_API_BASE_URL=${SITE_ORIGIN}/spring
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund
COPY --from=build /app/node_modules/typescript ./node_modules/typescript
COPY --from=build /app/public ./public
COPY --from=build /app/next.config.ts /app/tsconfig.json ./
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3001
HEALTHCHECK --interval=30s --start-period=12s --timeout=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:3001/auth').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","node_modules/next/dist/bin/next","start","--hostname","0.0.0.0","--port","3001"]
