# La imagen del frontend, en dos etapas (docker-compose.yml).

# 1) Compilar: Node arma la app (npm run build), como en el CI.
FROM node:24-alpine AS compilar
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# La dirección del backend queda dentro de la app al compilarla. Con /api, el navegador le pide todo a nginx, que
# pasa al backend lo que llega a /api/ (nginx.conf).
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

# 2) Entregar: nginx, con un usuario sin permisos de administrador, sirve los archivos compilados en el puerto 8080.
FROM nginxinc/nginx-unprivileged:1.30-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=compilar /app/dist /usr/share/nginx/html
EXPOSE 8080
