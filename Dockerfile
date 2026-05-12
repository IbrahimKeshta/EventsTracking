# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@10 --activate

COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["sh", "-c", "pnpm exec typeorm migration:run -d dist/src/database/data-source.js && node dist/src/main.js"]
