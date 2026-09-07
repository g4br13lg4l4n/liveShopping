# syntax=docker/dockerfile:1

# ---------- Etapa 1: dependencias + build ----------
FROM node:22-alpine AS build
WORKDIR /app

# Instala solo lo necesario para node-gyp (argon2 compila binarios nativos)
RUN apk add --no-cache python3 make g++

COPY package*.json ./
# --legacy-peer-deps: mismo bug de npm (arborist "Cannot read properties of
# null (reading 'edgesOut')") que en el frontend al resolver el arbol de
# dependencias sin exactitud total con el lockfile. Ver frontend/Dockerfile.
RUN npm install --no-audit --no-fund --legacy-peer-deps

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

# Poda devDependencies para dejar solo lo necesario en runtime
RUN npm prune --omit=dev

# ---------- Etapa 2: runtime ----------
FROM node:22-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN apk add --no-cache dumb-init \
    && addgroup -S nodeapp && adduser -S nodeapp -G nodeapp

COPY --from=build --chown=nodeapp:nodeapp /app/node_modules ./node_modules
COPY --from=build --chown=nodeapp:nodeapp /app/dist ./dist
COPY --from=build --chown=nodeapp:nodeapp /app/package.json ./package.json

USER nodeapp
EXPOSE 3000

# dumb-init evita procesos zombie y propaga señales correctamente (SIGTERM en docker stop)
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/main.js"]
