# Image de production de l'API NestJS.
# Build : docker build -f apps/api/Dockerfile -t modelbenin-api .
FROM node:22-alpine AS build
RUN corepack enable && apk add --no-cache openssl
WORKDIR /app

COPY pnpm-lock.yaml pnpm-workspace.yaml package.json .npmrc ./
COPY apps/api/package.json apps/api/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN pnpm install --frozen-lockfile

COPY tsconfig.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @modelbenin/shared build \
  && pnpm --filter @modelbenin/api run prisma:generate \
  && pnpm --filter @modelbenin/api build

FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/packages/shared/package.json ./packages/shared/package.json

USER node
EXPOSE 3001
WORKDIR /app/apps/api
CMD ["node", "dist/main"]
