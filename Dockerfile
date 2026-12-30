FROM node:22-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# The app's own address, for scripts and styles. It is fixed when the image is built.
ARG ASSET_ORIGIN
ENV ASSET_ORIGIN=$ASSET_ORIGIN NEXT_TELEMETRY_DISABLED=1
RUN pnpm build
# The packages get a layer of their own. They seldom change, but a build gives every file a new time, and
# the layer would look new. With a fixed time it stays the same one, and the server stores it once.
RUN mkdir /packages && mv .next/standalone/node_modules /packages/ && find /packages -exec touch -h -d @0 {} +

FROM node:22-bookworm-slim
WORKDIR /app
ARG RELEASE=unknown
# Each copy may use 640 MB (deploy/compose.yml). With this limit on its own objects, 50 people loading
# pages without a pause stayed under 490 MB, which leaves room for resizing large photographs.
# MALLOC_ARENA_MAX: resizing runs in many threads, and the system's memory library gives each its own store
# and seldom hands it back. With 200 products and 12 readers, one copy grew to 585 MB without it, 402 MB with it.
# HOSTNAME must be 0.0.0.0. With 127.0.0.1, Next.js 16.5.3 sends its own rewrites out as new
# requests with another host name, and every page answers 404.
# The router keeps an idle connection for 90 seconds. Whoever answers must hang up later than whoever asks: Next.js did after
# 6 seconds by itself, and a form sent at that moment was lost with an error 502 (AccessLobby, 29 December 2026).
# Never this number without stopping.mjs: a busy server would then need 97 seconds to stop.
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 KEEP_ALIVE_TIMEOUT=95000 RELEASE=$RELEASE NODE_OPTIONS=--max-old-space-size=256 MALLOC_ARENA_MAX=2
COPY --from=build --chown=node:node /packages ./
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/config ./config
COPY src/stopping.mjs ./
# Marks of orders that had their email, on a volume when a shop sends them (deploy/render.mjs).
RUN install -d -o node -g node /marks
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--import", "./stopping.mjs", "server.js"]
