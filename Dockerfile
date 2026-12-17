FROM node:24-alpine AS build
WORKDIR /app
RUN apk add --no-cache unzip
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run catalog && npm run build

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build --chown=node:node /app/build ./build
COPY --chown=node:node db ./db
COPY --chown=node:node scripts/migrate.ts scripts/account.ts scripts/import-progress.ts ./scripts/
COPY --chown=node:node src/lib/server/credentials.ts ./src/lib/server/
COPY --chown=node:node src/lib/progress-schema.ts ./src/lib/
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["sh", "-c", "node scripts/migrate.ts && exec node build"]
