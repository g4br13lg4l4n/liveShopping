# syntax=docker/dockerfile:1

# ---------- Etapa 1: dependencias (compartida por dev y build) ----------
FROM node:22-alpine AS deps
WORKDIR /app

COPY package*.json ./
# --legacy-peer-deps: evita un bug conocido de npm (arborist "Cannot read
# properties of null (reading 'edgesOut')") al resolver el arbol de peer
# dependencies de vitest (usado por el nuevo test runner de Angular 22) sin
# un package-lock.json presente. No aplica al backend, cuyo arbol de
# dependencias no dispara ese caso.
RUN npm install --no-audit --no-fund --legacy-peer-deps

# ---------- Etapa "development": usada por docker-compose.override.yml ----------
# Corre el dev-server de Angular (`ng serve`, con recarga en caliente)
# en vez de nginx sirviendo un build estatico. docker-compose.override.yml
# sincroniza ./frontend/src dentro del contenedor en cada cambio (Docker
# Compose Watch) sin necesitar reconstruir la imagen. Puerto 80 (no 4200)
# para reusar el mismo mapeo de puertos que la imagen de produccion.
FROM deps AS development
COPY . .
EXPOSE 80
CMD ["npx", "ng", "serve", "--host", "0.0.0.0", "--port", "80"]

# ---------- Etapa "build": imagen de produccion ----------
FROM deps AS build
COPY . .

# API_URL se puede inyectar como build-arg si se necesita otra URL en build time
ARG API_URL=http://localhost:3000/api
RUN npm run build -- --configuration=production

# ---------- Etapa 2: runtime (nginx) ----------
FROM nginx:1.27-alpine AS runtime

RUN rm -rf /usr/share/nginx/html/*
COPY --from=build /app/dist/frontend/browser /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
