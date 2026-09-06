# ADR-001: Arquitectura tecnica de "Bazar en Vivo"

**Estado:** Aceptado
**Fecha:** 2026-09-06
**Deciden:** Gabriel Galan (negocio y producto) + Claude (arquitectura tecnica)

## Contexto

El proyecto pasa de un prototipo (panel web de un solo archivo HTML) a una
aplicacion real, multiusuario, con persistencia confiable, pensada para
crecer con el negocio (ventas por live, control de clientes, pedidos,
pagos parciales, entregas e inventario). Se pidio explicitamente:

- Frontend en Angular (ultima version estable).
- Backend y persistencia en NestJS + PostgreSQL.
- Orquestacion con Docker.
- Versionado con Git desde el inicio.
- Una arquitectura pensada para prevenir errores (no solo para tener
  funcionalidades), con seguridad y UX/UI cuidados desde el diseno.

Restricciones reales del negocio: una sola persona o un equipo muy pequeno
operando el negocio, presupuesto de hosting bajo, picos de carga
concentrados durante los lives (ventana corta de alta concurrencia de
escritura sobre `productos.stock` y `pedidos`), y necesidad de integridad
en los datos financieros (nadie puede "perder" una venta o un pago).

## Decision

Se adopta un **monolito modular** de dos capas desplegadas por separado:

```
Angular SPA  <-- HTTPS/JSON -->  NestJS REST API  <-- SQL -->  PostgreSQL
   (nginx)                        (modular por dominio)
```

Todo corre en contenedores Docker orquestados con Docker Compose:
`postgres`, `backend`, `frontend`. El backend se organiza en modulos por
contexto de negocio (no por capa tecnica): `auth`, `usuarios`, `productos`,
`clientes`, `pedidos` (incluye `pagos` como sub-recurso), `entregas` y
`lives`, cada uno con su propio controller/service/entities/dto, mas un
modulo `common` para lo transversal (guards, filtros, decoradores,
entidad base).

## Opciones consideradas

### Opcion A: Monolito modular (elegida)

| Dimension | Evaluacion |
|---|---|
| Complejidad | Baja-media: un solo runtime, un solo despliegue, transacciones ACID nativas de Postgres. |
| Costo | Bajo: un contenedor de API y uno de base de datos alcanzan para el volumen esperado (decenas de pedidos por live, no miles por segundo). |
| Escalabilidad | Vertical facil (mas CPU/RAM al contenedor); horizontal posible mas adelante duplicando el contenedor `backend` detras de un balanceador, porque es *stateless* (el estado vive solo en Postgres y en el JWT). |
| Familiaridad del equipo | Alta: es el stack pedido explicitamente (Angular + NestJS + Postgres). |

**Pros:** una sola transaccion de base de datos puede cubrir "crear pedido
+ crear items + descontar stock" de forma atomica; no hay llamadas de red
entre servicios que puedan fallar a medias; mas facil de razonar, depurar
y operar con recursos limitados.
**Contras:** si el negocio creciera muchisimo (varios operadores, altisimo
volumen), un monolito eventualmente pide dividirse. No es el caso hoy ni
en un futuro cercano.

### Opcion B: Microservicios (por dominio: productos, pedidos, pagos...)

| Dimension | Evaluacion |
|---|---|
| Complejidad | Alta: requiere orquestacion, descubrimiento de servicios, manejo de fallos parciales, mensajeria. |
| Costo | Alto: multiples contenedores, posible broker de mensajes, mas infraestructura. |
| Escalabilidad | Excelente, pero resuelve un problema que este negocio no tiene. |
| Familiaridad del equipo | Baja utilidad practica para un solo desarrollador/operador. |

**Pros:** escalado independiente por dominio, aislamiento de fallos.
**Contras:** la operacion "vender un producto en el live" toca
productos+clientes+pedidos+pagos+stock en la misma accion; partirlo en
servicios distintos obliga a implementar transacciones distribuidas
(sagas, compensaciones) solo para lograr lo que una transaccion SQL local
hace gratis y de forma mas confiable. Sobre-ingenieria para el tamano del
negocio.

### Opcion C: Backend-as-a-Service / serverless (Supabase, Firebase, etc.)

| Dimension | Evaluacion |
|---|---|
| Complejidad | Baja para arrancar, pero baja tambien el control sobre reglas de negocio complejas (calculo de margen, transiciones de estado de pedido). |
| Costo | Variable, puede crecer rapido con RLS/funciones. |
| Escalabilidad | Buena, pero no es el requisito. |
| Familiaridad del equipo | No es el stack pedido (se pidio explicitamente NestJS + Postgres propio). |

**Contras determinante:** menos control transaccional fino y reglas de
negocio (margenes, estados de pedido, control de stock) quedarian
repartidas entre reglas de la plataforma y funciones edge, dificultando
auditar el dinero. Se descarta.

## Decisiones tecnicas derivadas

### ORM: TypeORM 1.x (no Prisma)

TypeORM se integra de forma nativa con NestJS (`@nestjs/typeorm`), soporta
`DataSource` + migraciones versionadas en SQL/TS, y permite transacciones
explicitas (`QueryRunner`) necesarias para la operacion critica de crear
un pedido y descontar stock de forma atomica. Se usa la rama 1.x (API con
`DataSource`, no la `Connection` legada de 0.3.x) por ser la version
estable publicada actualmente en npm.

**Regla de oro de seguridad:** `synchronize: false` siempre. El esquema
solo cambia mediante migraciones versionadas y revisadas, nunca de forma
automatica al arrancar la app (evita perdida de datos accidental en
produccion).

### Rate limiting: `express-rate-limit` en vez de `@nestjs/throttler`

Se investigo `@nestjs/throttler` (opcion nativa de Nest para rate
limiting). Todas sus versiones publicadas en npm (hasta la 6.5.0) declaran
como peer dependency `@nestjs/common` hasta la v11; no soportan aun Nest
v12. En vez de forzar una instalacion con conflictos de dependencias
(riesgo de romper builds futuros), se opta por `express-rate-limit`
(middleware de Express, sin dependencia de version de Nest) aplicado
directamente en `main.ts` sobre las rutas de autenticacion
(`/api/auth/login`, `/api/auth/refresh`), que son el objetivo tipico de
ataques de fuerza bruta. Queda documentado para revisar si
`@nestjs/throttler` publica soporte para Nest 12 mas adelante.

### Autenticacion y autorizacion

- **JWT de acceso + refresco.** El access token vive poco (15 min por
  defecto) y viaja en memoria del cliente (Authorization header); el
  refresh token vive mas (7 dias) y se guarda en una cookie `httpOnly`,
  `Secure`, `SameSite=strict`, para que un XSS no pueda robarlo con
  JavaScript.
- **Hash de contrasenas con argon2** (ganador del Password Hashing
  Competition, mas resistente a ataques por GPU que bcrypt).
- **RBAC simple por rol** (`admin`, `operador`) mediante un decorador
  `@Roles()` y un `RolesGuard`, para separar quien puede, por ejemplo,
  borrar productos de quien solo registra pedidos durante un live.
- **Validacion de entrada centralizada** con `class-validator` +
  `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted:
  true`) para que ningun campo no declarado llegue a tocar la base de
  datos.
- **Cabeceras de seguridad** con Helmet, y **CORS** restringido al origen
  del frontend (variable de entorno `CORS_ORIGIN`), nunca `*`.
- **Consultas parametrizadas** de forma nativa via TypeORM (Query
  Builder/Repository), lo que elimina la clase de vulnerabilidad de
  inyeccion SQL por concatenacion de strings.

### Modelo de pagos: tabla propia, no columnas planas

A diferencia del prototipo (un pedido con un solo campo de "monto
pagado"), aqui `pagos` es una tabla independiente relacionada 1\:N con
`pedidos`. Esto es una mejora real que habilita la base de datos
relacional: un pedido puede tener **varios pagos parciales** (anticipo +
liquidacion, por ejemplo) sin perder el historial de cada uno (metodo,
fecha, evidencia). El estado de pago del pedido (`pendiente`, `parcial`,
`pagado`, `reembolsado`) se deriva sumando sus pagos, no se declara a
mano, evitando que ambos datos queden inconsistentes entre si.

### Concurrencia y sobreventa durante un live

El riesgo real del negocio ocurre durante el live: varias personas pueden
"apartar" el mismo producto casi al mismo tiempo. La creacion de un
pedido se implementa como **una sola transaccion de base de datos** que:

1. Bloquea la fila del producto (`SELECT ... FOR UPDATE`).
2. Verifica que el stock disponible alcance.
3. Descuenta el stock y crea el pedido + sus items.
4. Si cualquier paso falla, todo se revierte (`ROLLBACK`).

Esto resuelve de raiz la condicion de carrera que en el prototipo (JS en
el navegador, sin transacciones) solo se evitaba "en el mejor de los
casos".

## Consecuencias

- Se gana: integridad transaccional real, auditoria de pagos, control de
  acceso, y un despliegue reproducible con `docker compose up`.
- Se vuelve mas pesado: ya no basta con abrir un HTML; hace falta Docker
  para levantar el entorno completo (documentado en el README).
- A revisar en el futuro: si el negocio crece a varios operadores
  simultaneos en distintas ciudades, evaluar separar `lives`/`pedidos` en
  un servicio de lectura replicada; hoy es prematuro.

## Elementos de accion

1. [x] Definir el modelo relacional (entidades y relaciones).
2. [x] Configurar TypeORM con migraciones (no `synchronize`).
3. [x] Implementar auth JWT access+refresh con RBAC.
4. [x] Escribir Dockerfiles multi-stage y docker-compose.yml.
5. [ ] Generar y ejecutar la primera migracion contra Postgres real
   (pendiente de que el usuario ejecute `docker compose up` en su
   maquina, ya que este entorno de trabajo no tiene Docker disponible
   para verificarlo de forma automatica).
6. [ ] Ejecutar `npm install` real en `backend/` y `frontend/` (o dejar
   que lo haga el build de Docker) para confirmar que no hay conflictos
   de version en el arbol de dependencias final.
