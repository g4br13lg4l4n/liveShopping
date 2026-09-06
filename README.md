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

## Desarrollo local (sin reconstruir la imagen en cada cambio)

Para trabajar con recarga en caliente, levanta solo Postgres con Docker y
corre backend/frontend directo en tu maquina:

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
con precio sugerido, ver total) y **productos** (listado + alta con
calculadora de margen en vivo). El backend expone TODA la funcionalidad de
clientes, pagos y lives via API (documentada en Swagger); las pantallas
correspondientes en Angular son el siguiente paso natural a construir
sobre esta base (los servicios Angular ya estan listos en
`frontend/src/app/core/services/`).

## Seguridad (resumen, ver [`SECURITY.md`](SECURITY.md))

JWT de acceso corto + refresh en cookie httpOnly, contrasenas con argon2,
RBAC por rol, rate limiting en login/refresh, cabeceras Helmet, CORS
restringido, validacion estricta de entrada, consultas parametrizadas
(TypeORM), y la operacion de venta protegida con transacciones y bloqueo
de fila para evitar sobreventa.

## Investigacion de negocio (Tasks 1 y 2)

La investigacion de herramientas de tendencias de venta y metodologias de
venta por live (pedida al inicio del proyecto) esta documentada en el
proyecto de Claude, en `claude/guia-herramientas-y-procesos.md`.
