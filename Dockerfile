FROM node:22-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY index.html tsconfig.json vite.config.mjs ./
COPY schemas ./schemas
COPY scripts ./scripts
COPY src ./src
COPY avatar-tasarim ./avatar-tasarim
COPY public ./public

RUN npm run validate && npm run typecheck && npm run build \
  && find dist -type f \( -name '*.br' -o -name '.DS_Store' \) -delete

FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
