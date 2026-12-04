# syntax=docker/dockerfile:1

# ---- build stage: compile TypeScript and install production dependencies ----
FROM node:24-bookworm-slim AS build
WORKDIR /app

# Only needed if `canvas` (via chartjs-node-canvas) has no prebuilt binary for
# the Node version in use and npm has to compile it from source.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ pkg-config \
      libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev \
 && rm -rf /var/lib/apt/lists/*

# Install from the committed lockfile (fails if it is out of sync with package.json)
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build \
 && npm prune --omit=dev

# ---- runtime stage: no compilers, no dev dependencies, non-root ----
FROM node:24-bookworm-slim AS runtime
WORKDIR /app

# Fonts so chart labels render; fontconfig is used by canvas/pango.
RUN apt-get update \
 && apt-get install -y --no-install-recommends fontconfig fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production \
    NODE_OPTIONS="--max-old-space-size=4096 --unhandled-rejections=warn"

COPY --from=build --chown=node:node /app/package.json /app/package-lock.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

USER node

# AIRCITY_PROCESS_API_PORT defaults to 2001
EXPOSE 2001
CMD ["node", "dist/main"]
