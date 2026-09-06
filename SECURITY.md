# Seguridad

Resumen de las medidas implementadas y recomendaciones antes de exponer
este sistema fuera de una red local/confiable.

## Implementado

- **Autenticacion JWT de dos tokens.** Access token de vida corta (15 min
  por defecto) enviado por header `Authorization`; refresh token de vida
  larga (7 dias) en cookie `httpOnly`, `Secure` (en produccion) y
  `SameSite=strict`, con path restringido a `/api/auth`, de modo que
  JavaScript en el navegador nunca puede leerlo (mitiga robo por XSS).
- **Hash de contrasenas con argon2** (nunca se guarda ni se loguea la
  contrasena en claro).
- **Hash del refresh token en base de datos** (nunca el token en claro),
  con deteccion de reuso: si alguien presenta un refresh token que no
  coincide con el hash guardado, se revoca la sesion completa.
- **RBAC** simple (`admin` / `operador`) via `@Roles()` + `RolesGuard`.
  Toda la API esta protegida por defecto; un endpoint solo se abre con
  `@Public()`.
- **Rate limiting** en `/api/auth/login` y `/api/auth/refresh`
  (`express-rate-limit`) para dificultar fuerza bruta.
- **Cabeceras HTTP de seguridad** con Helmet (backend) y cabeceras basicas
  en nginx (frontend).
- **CORS restringido** al origen configurado en `CORS_ORIGIN` (nunca `*`),
  con `credentials: true` solo para ese origen.
- **Validacion estricta de entrada** (`class-validator` + `ValidationPipe`
  global con `whitelist` + `forbidNonWhitelisted`): cualquier campo no
  declarado en el DTO es rechazado, no simplemente ignorado.
- **Consultas parametrizadas** de forma nativa (TypeORM Repository/Query
  Builder), sin concatenacion de strings en SQL.
- **Transacciones con bloqueo de fila** (`SELECT ... FOR UPDATE`) en la
  creacion de pedidos, para evitar sobreventa de stock por condiciones de
  carrera durante un live.
- **Variables de entorno validadas al arrancar** (Joi): la app no arranca
  si falta un secreto o una credencial de base de datos.
- **`synchronize: false` siempre**: el esquema de base de datos solo
  cambia por migraciones versionadas y revisadas, nunca automaticamente.
- **Swagger desactivable** por variable de entorno (`ENABLE_SWAGGER=false`)
  para no exponer el mapa completo de la API en produccion si no se desea.

## Recomendado antes de exponer esto a internet publico

1. **HTTPS/TLS.** Este proyecto no termina TLS por si mismo (nginx sirve
   HTTP plano). Pon un reverse proxy (Caddy, Traefik, o el balanceador de
   tu proveedor de hosting) delante que termine TLS con un certificado
   valido, y sirve el frontend solo por `https://`.
2. **Secretos reales y unicos.** Nunca uses los valores de
   `.env.example` en un entorno real. Genera cada secreto
   (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`,
   `DB_PASSWORD`) por separado y de al menos 32 caracteres aleatorios.
3. **Backups de la base de datos.** El volumen `pgdata` persiste los datos
   entre reinicios de los contenedores, pero NO es un backup. Configura
   `pg_dump` periodico hacia almacenamiento externo antes de operar con
   datos reales de clientes y pagos.
4. **Revisar `CORS_ORIGIN`** para que apunte exactamente al dominio real
   del frontend en produccion (no `localhost`).
5. **Cambiar la contrasena del admin sembrado** (`ADMIN_SEED_PASSWORD`)
   inmediatamente despues del primer login, y no reutilizar ese usuario
   para el uso diario si el negocio crece a mas de un operador (crear un
   usuario `operador` por persona, para poder auditar quien hizo que).
6. **Considerar 2FA** si el negocio maneja pagos de terceros a traves del
   panel (fuera del alcance de esta primera version).
7. **Monitoreo/alertas.** No hay logging centralizado ni alertas de
   errores todavia; para operacion seria, considerar enviar los logs del
   backend a un servicio externo (o al menos revisar
   `docker compose logs backend` periodicamente).
