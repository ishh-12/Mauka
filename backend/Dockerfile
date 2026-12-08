FROM node:22-alpine AS dependencies
WORKDIR /app
COPY package.json package-lock.json* ./
COPY backend/package.json backend/package.json
COPY frontend/package.json frontend/package.json
RUN npm ci --omit=dev --workspace=backend

FROM node:22-alpine AS runtime
WORKDIR /app
RUN apk upgrade --no-cache
ENV NODE_ENV=production
ENV PORT=5001
COPY --from=dependencies /app/node_modules ./node_modules
COPY package.json package-lock.json* ./
COPY backend/package.json backend/package.json
COPY backend/ backend/
RUN mkdir -p /app/uploads /app/logs \
    && chown -R node:node /app \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
USER node
EXPOSE 5001
HEALTHCHECK --interval=30s --timeout=5s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:5001/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "backend/server.js"]
