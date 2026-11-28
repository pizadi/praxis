FROM node:22-alpine AS build
WORKDIR /src
# Liara npm mirror (fast in Iran). Override with a build-arg if undesired.
ARG NPM_REGISTRY=https://package-mirror.liara.ir/repository/npm/
COPY package.json package-lock.json* ./
RUN npm ci --registry=${NPM_REGISTRY} --fetch-timeout=120000 --fetch-retries=200 \
    || npm install --registry=${NPM_REGISTRY} --fetch-timeout=120000 --fetch-retries=200
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM nginx:alpine
# Arvan Alpine mirror (fast in Iran); version derived from the base image.
ARG ALPINE_MIRROR=http://mirror.arvancloud.ir/alpine
COPY tls-cert.sh /docker-entrypoint.d/05-tls-cert.sh
RUN v="v$(cut -d. -f1,2 /etc/alpine-release)" \
    && printf '%s/%s/main\n%s/%s/community\n' "$ALPINE_MIRROR" "$v" "$ALPINE_MIRROR" "$v" > /etc/apk/repositories \
    && apk add --no-cache openssl && chmod 755 /docker-entrypoint.d/05-tls-cert.sh
COPY --from=build /src/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
