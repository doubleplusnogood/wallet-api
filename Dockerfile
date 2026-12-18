## Stage 1 - builds dist directory, requires dev dependencies
FROM node:24-trixie-slim AS build

# Disable Prisma telemetry and version check
ENV CHECKPOINT_DISABLE=1

WORKDIR /app

COPY package.json package-lock.json ./

# Skip postinstall "prisma generate" here so that
# changes to schema.prisma do not rerun this step
RUN npm ci --ignore-scripts

# Build prisma before copying src, so that src edits
# do not trigger prisma rebuild.
COPY tsconfig.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm exec prisma generate

# applying .dockerignore rules
COPY . .

RUN npm run build

## Stage 2 - takes dist from Stage 1 and installs only prod dependencies
FROM node:24-trixie-slim

ENV NODE_ENV=production

WORKDIR /app

COPY package.json package-lock.json ./

# omit dev and optional to include only prod dependencies
# prisma client is already compiled in dist dir after Stage 1, skip postinstall here
RUN npm ci --omit=dev --omit=optional --ignore-scripts

COPY --from=build /app/dist ./dist

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]
