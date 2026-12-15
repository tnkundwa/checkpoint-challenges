# Stage 1: compile TypeScript
FROM node:22-slim AS build
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src/ src/
RUN npm run build

# Stage 2: install production dependencies only
FROM node:22-slim AS deps
WORKDIR /srv
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Stage 3: runtime image (patched OS packages, no npm)
FROM node:22-slim
WORKDIR /srv
ENV NODE_ENV=production
RUN apt-get update \
 && apt-get upgrade -y \
 && rm -rf /var/lib/apt/lists/* \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY package.json ./
COPY --from=deps /srv/node_modules node_modules/
COPY --from=build /srv/dist dist/

EXPOSE 4000
CMD ["node", "dist/server.js"]