# ---- build ----
FROM node:22.20.0-alpine3.22 AS build
RUN apk add --no-cache openssl
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY prisma ./prisma
COPY src ./src
RUN npm run build

# ---- runtime ----
FROM node:22.20.0-alpine3.22 AS runtime
RUN apk add --no-cache openssl tini
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
# Production deps plus the Prisma CLI (needed for `migrate deploy` at start-up)
RUN npm ci --omit=dev && npm install --no-save prisma@6.16.2 && npm cache clean --force
COPY prisma ./prisma
COPY --from=build /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build /app/dist ./dist
COPY docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=15s --timeout=5s --start-period=40s --retries=5 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-4000}/api/health" || exit 1
ENTRYPOINT ["/sbin/tini", "--", "./docker-entrypoint.sh"]
