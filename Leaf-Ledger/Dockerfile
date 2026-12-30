FROM node:24-bookworm-slim AS deps

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY package*.json ./

RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

FROM node:24-bookworm-slim

WORKDIR /app

ENV NODE_ENV=production PORT=4420 DATA_DIR=/app/data

COPY --from=deps /app/node_modules ./node_modules

COPY --chown=node:node . .

RUN mkdir -p /app/data /app/ssl && chown node:node /app/data /app/ssl

USER node

EXPOSE 4420

CMD ["node", "server.js"]
