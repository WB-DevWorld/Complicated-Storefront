# Built from the top of the repository, because the dashboard uses the shop's own rules in src/:
#   docker build -f dashboard/Dockerfile .
FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY dashboard/package.json dashboard/pnpm-lock.yaml dashboard/
RUN cd dashboard && pnpm install --frozen-lockfile --ignore-workspace
COPY src ./src
COPY dashboard ./dashboard
ENV NEXT_TELEMETRY_DISABLED=1
RUN cd dashboard && pnpm build
# The packages in a layer of their own with a fixed time, as in the shop's Dockerfile: a release that changes none of them
# adds only our own code to the server's disk.
RUN cd dashboard/.next/standalone && mkdir -p /packages/dashboard && mv node_modules /packages/ && mv dashboard/node_modules /packages/dashboard/ && find /packages -exec touch -h -d @0 {} +

# The back end travels in the same image, so both are always of one commit, and released and taken back together.
FROM node:22-bookworm-slim AS backend
WORKDIR /app/backend
RUN corepack enable
COPY backend/package.json backend/pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --ignore-workspace
COPY backend/tsconfig.json backend/tsconfig.build.json ./
COPY backend/src ./src
RUN pnpm build
# pnpm's two notes about itself hold the time, so they go too. Nothing that runs reads them.
RUN CI=true pnpm prune --prod && rm node_modules/.modules.yaml node_modules/.pnpm-workspace-state-v1.json && mkdir -p /packages/backend && mv node_modules /packages/backend/ && find /packages -exec touch -h -d @0 {} +

FROM node:22-bookworm-slim
WORKDIR /app/dashboard
ARG RELEASE=unknown
# The router keeps an idle connection for 90 seconds. Whoever answers must hang up later than whoever asks: Next.js did after
# 6 seconds by itself, and a form sent at that moment was lost with an error 502 (AccessLobby, 29 December 2026).
# Never this number without stopping.mjs: a busy server would then need 97 seconds to stop.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 KEEP_ALIVE_TIMEOUT=95000 RELEASE=$RELEASE
COPY --from=build --chown=node:node /packages /app
COPY --from=backend /packages /app
COPY --from=build --chown=node:node /app/dashboard/.next/standalone /app
COPY --from=build --chown=node:node /app/dashboard/.next/static ./.next/static
COPY --chown=node:node config /app/config
COPY src/stopping.mjs ./
COPY backend/package.json /app/backend/
COPY backend/migrations /app/backend/migrations
COPY --from=backend /app/backend/dist /app/backend/dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--import", "./stopping.mjs", "server.js"]
