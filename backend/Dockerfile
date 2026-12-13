FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
RUN npm ci
COPY tsconfig.base.json ./
COPY backend backend
COPY scripts scripts
RUN npm run db:generate && npm run build -w backend
USER node
EXPOSE 4000
CMD ["node", "backend/dist/server.js"]
