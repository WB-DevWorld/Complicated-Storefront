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

FROM node:22-bookworm-slim
WORKDIR /app/dashboard
ARG RELEASE=unknown
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 RELEASE=$RELEASE
COPY --from=build --chown=node:node /app/dashboard/.next/standalone /app
COPY --from=build --chown=node:node /app/dashboard/.next/static ./.next/static
COPY --chown=node:node config /app/config
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
