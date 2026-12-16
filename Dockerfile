# Stage 1
FROM node:24-trixie-slim AS build

WORKDIR /app

COPY package.json package-lock.json ./

# Skip postinstall "prisma generate" here so that
# changes to schema.prisma do not rerun this step
RUN npm ci --ignore-scripts

COPY . .

RUN npm exec prisma generate

RUN npm run build
