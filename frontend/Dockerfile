FROM node:20-alpine AS build
WORKDIR /app
ARG VITE_API_URL=/api/v1
ENV VITE_API_URL=$VITE_API_URL
COPY package.json package-lock.json* ./
COPY frontend/package.json frontend/package.json
COPY backend/package.json backend/package.json
RUN npm ci --include=dev
COPY frontend/ frontend/
WORKDIR /app/frontend
RUN npm run build

FROM nginx:alpine AS production
RUN apk upgrade --no-cache
COPY docker/nginx/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
RUN addgroup -S nginxapp && adduser -S nginxapp -G nginxapp \
    && chown -R nginxapp:nginxapp /var/cache/nginx /var/run /etc/nginx/conf.d /usr/share/nginx/html
USER nginxapp
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
