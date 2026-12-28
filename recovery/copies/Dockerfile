# Sends copies of databases to another provider, and brings them back. docs/operations/RECOVERY.md.
#   docker build --build-arg POSTGRES=16 recovery/copies
# The same major version as the database it copies: its tools and its test restore must fit.
ARG POSTGRES=16
FROM node:22-bookworm-slim AS packages
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod --ignore-workspace

FROM postgres:${POSTGRES}-bookworm
ENV NODE_ENV=production PATH=/usr/lib/postgresql/$PG_MAJOR/bin:$PATH
COPY --from=packages /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=packages /app/node_modules ./node_modules
COPY package.json *.mjs ./
RUN mkdir -p /work && chown postgres:postgres /work && chmod 700 /work
USER postgres
ENTRYPOINT []
# Healthy while the last good copy, or the last look that found no change, is less than an hour old.
HEALTHCHECK --interval=60s --timeout=5s --start-period=120s CMD test -n "$(find /tmp/sent -mmin -60 2>/dev/null)"
CMD ["node", "keep.mjs"]
