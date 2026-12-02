FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY index.html vite.config.js ./
COPY public/ public/
COPY src/ src/
RUN npm run build

FROM nginx:stable-alpine
ENV TRIPS_API_TARGET=http://trips-api:8080
ENV TRIPS_PROVIDER_TARGET=http://trips-providers:8081
ENV NGINX_ENVSUBST_FILTER="^TRIPS_(API|PROVIDER)_TARGET$"
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 80
