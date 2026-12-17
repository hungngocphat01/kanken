FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN test -s static/catalog.json && npm run build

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
CMD ["node", "build"]
