# Bazar en Vivo

Sistema de control de ventas por live (productos, clientes, pedidos, pagos
y lives) para el negocio de reventa de articulos de hogar y temporada en
Jalapa y Tacotalpa, Tabasco.

Stack: **Angular 22** (frontend) + **NestJS 12** (backend) + **PostgreSQL 18**
(persistencia), todo orquestado con **Docker Compose**.

Ver la decision de arquitectura completa en [`docs/ADR-001-arquitectura.md`](docs/ADR-001-arquitectura.md).

## Estructura del proyecto

```
.
├── backend/          API NestJS (auth, productos, clientes, pedidos, pagos, lives)
├── frontend/         SPA Angular
├── docs/             Decisiones de arquitectura (ADR)
├── docker-compose.yml
├── .env.example      Plantilla de variables de entorno (copiar a .env)
└── README.md
```

## Requisitos

- Docker Desktop (o Docker Engine + Compose v2) instalado y corriendo.
- Nada mas: Node/Postgres NO hacen falta localmente, todo corre en
  contenedores.

## Puesta en marcha (Docker)

1. Copia el archivo de variables de entorno y ajusta los secretos:

   ```bash
   cp .env.example .env
   ```

   Como minimo, cambia `DB_PASSWORD`, `JWT_ACCESS_SECRET`,
   `JWT_REFRESH_SECRET`, `COOKIE_SECRET` y `ADMIN_SEED_PASSWORD` por
   valores propios (no uses los de ejemplo). Puedes generar secretos
   fuertes con:

   ```bash
   openssl rand -base64 48
   ```

2. Levanta todo el stack:

   ```bash
   docker compose up --build
   ```

   Esto levanta `postgres`, `backend` (NestJS) y `frontend` (Angular
   servido por nginx, que ademas hace de proxy hacia el backend en `/api`).

3. En otra terminal, con los contenedores ya corriendo, aplica las
   migraciones (crea las tablas) y crea el primer usuario administrador:

   ```bash
   docker compose exec backend npm run migration:run
   docker compose exec backend npm run seed
   ```

   El script de seed usa `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` de tu
   `.env`. **Cambia esa contrasena en cuanto inicies sesion la primera vez.**

4. Abre la app:

   - Frontend: http://localhost:4200
   - API (Swagger): http://localhost:3000/api/docs

## Desarrollo con Docker Compose Watch (recomendado)

Para no tener que correr `docker compose up --build` cada vez que cambias
una linea de codigo, el proyecto trae un `docker-compose.override.yml` que
Docker Compose aplica automaticamente (sin flags extra) sobre
`docker-compose.yml`. Convierte backend y frontend en sus versiones de
desarrollo (`nest start --watch` y `ng serve`, con recarga en caliente) y
usa [Docker Compose Watch](https://docs.docker.com/compose/how-tos/file-watch/)
para sincronizar tu codigo dentro de los contenedores ya corriendo.

Requiere Docker Compose 2.22 o mas reciente (trae el comando
`docker compose watch`). Verifica tu version con `docker compose version`;
si es menor, actualiza Docker Desktop.

1. Levanta todo el stack una vez (o cuando cambies dependencias/Dockerfile):

   ```bash
   docker compose up -d --build
   ```

2. Aplica migraciones y seed la primera vez (igual que en produccion, ver
   arriba).

3. Deja esto corriendo mientras programas:

   ```bash
   docker compose watch
   ```

   Cada vez que guardes un archivo en `backend/src` o `frontend/src`, se
   sincroniza solo dentro del contenedor (sin rebuild): NestJS recompila y
   reinicia, y Angular hace su recarga en caliente de siempre. Si cambias
   `package.json`, el lockfile, o archivos de configuracion como
   `tsconfig.json`/`angular.json`, Compose Watch reconstruye esa imagen
   automaticamente por ti — tampoco hace falta correrlo a mano.

**Para un despliegue real** (no tu maquina de desarrollo), este override
NO debe aplicarse: o borras/renombras el archivo antes de desplegar, o
fuerzas a Compose a ignorarlo nombrando el archivo base de forma explicita:

```bash
docker compose -f docker-compose.yml up --build -d
```

## Alternativa: correr backend/frontend fuera de Docker

Si prefieres no usar Docker en absoluto para backend/frontend durante el
desarrollo (por ejemplo, para depurar con tu IDE directo), levanta solo
Postgres con Docker y corre backend/frontend nativos en tu maquina:

```bash
docker compose up postgres
```

En otra terminal:

```bash
cd backend
npm install
npm run start:dev   # backend en http://localhost:3000
```

Y en otra:

```bash
cd frontend
npm install
npm start           # frontend en http://localhost:4200 (ng serve)
```

Asegurate de que tu `.env` (o variables exportadas en tu shell) apunten
`DB_HOST=localhost` en este modo, ya que fuera de Docker Compose el
contenedor de Postgres se alcanza en `localhost`, no en `postgres`.

## Modulos implementados

| Modulo | Que cubre |
|---|---|
| Auth | Login, refresh token (cookie httpOnly), logout, JWT + RBAC (`admin`/`operador`) |
| Productos | Catalogo, SKU, filtro financiero (precio sugerido y margen), stock |
| Clientes | Alta con autocompletado/deduplicacion por telefono o nombre, historial de compras |
| Pedidos | Registro de venta con multiples productos, transaccion atomica que evita sobreventa de stock durante el live, ciclo de estados validado |
| Pagos | Pagos parciales por pedido (tabla propia), estado de pago derivado (pendiente/parcial/pagado/reembolsado) |
| Lives | Registro de transmisiones, productos mostrados, KPIs calculados (ventas, ganancia, productos mas pedidos) |

## Estado del frontend

Estan implementadas las pantallas de **login**, **registrar pedido** (el
flujo principal durante un live: buscar/crear cliente, agregar productos
con precio sugerido, ver total), **productos** (listado + alta con
calculadora de margen en vivo), **clientes** (lista + historial con KPIs:
total gastado, ticket promedio, producto favorito, cliente frecuente) y
**reportes** (productos ganadores, reposicion sugerida, desempeno por
plataforma). El backend expone TODA la funcionalidad de pagos y lives via
API (documentada en Swagger); las pantallas correspondientes en Angular
son el siguiente paso natural a construir sobre esta base (los servicios
Angular ya estan listos en `frontend/src/app/core/services/`).

## Seguridad (resumen, ver [`SECURITY.md`](SECURITY.md))

JWT de acceso corto + refresh en cookie httpOnly, contrasenas con argon2,
RBAC por rol, rate limiting en login/refresh, cabeceras Helmet, CORS
restringido, validacion estricta de entrada, consultas parametrizadas
(TypeORM), y la operacion de venta protegida con transacciones y bloqueo
de fila para evitar sobreventa.

## Antes de construir con Docker (evitar builds rotos)

`docker compose up --build` compila el codigo dentro del contenedor, en
un entorno limpio sin cache de tu editor — es el peor lugar para
descubrir un error de tipos o una plantilla rota, porque el feedback
tarda minutos y el log es largo. Antes de reconstruir, corre localmente
en cada carpeta (necesita `npm install` una vez):

```bash
cd backend && npm run verify
```

```bash
cd frontend && npm run verify
```

Cada `verify` encadena, en este orden, exactamente lo que Docker haria
fallar mas tarde pero en segundos y con el error localizado:

1. `typecheck` — `tsc --noEmit`, sin emitir nada. Atrapa errores de tipos
   (como el de `ConfigService.getOrThrow` o el de `pagos.service.ts` que
   rompieron el build) sin esperar a una compilacion completa.
2. `test` — la suite de Vitest (`*.spec.ts`, junto a cada archivo que
   prueban). **Vitest no chequea tipos** (transpila con esbuild), por eso
   `typecheck` va primero y por separado.
3. `build` — la compilacion real (`nest build` / `ng build`), que en el
   frontend ademas valida las plantillas (pipes, bindings) via el
   compilador de Angular, algo que `tsc` por si solo no hace.

Regla practica al agregar codigo nuevo: si tocas un servicio o utilidad
con logica (calculos, formularios, mapeos de datos), agrega o actualiza
su `*.spec.ts` junto a el seria en el mismo commit, siguiendo los
ejemplos ya existentes en `backend/src/*/*.spec.ts` (mockean sus
repositorios/DataSource a mano, sin `@nestjs/testing`, para que sean
rapidos). Un pipe nuevo en un componente standalone de Angular
(`| number`, `| date`, etc.) necesita importar el pipe correspondiente de
`@angular/common` en el arreglo `imports` del componente — `ng build`
lo detecta si falta, `tsc` solo no.

## Investigacion de negocio (Tasks 1 y 2)

La investigacion de herramientas de tendencias de venta y metodologias de
venta por live (pedida al inicio del proyecto) esta documentada en el
proyecto de Claude, en `claude/guia-herramientas-y-procesos.md`.
