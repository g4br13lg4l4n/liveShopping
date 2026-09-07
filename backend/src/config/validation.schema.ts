import Joi from 'joi';

/**
 * Esquema de validacion de variables de entorno. La app NO arranca si
 * falta algo critico (falla rapido y con un mensaje claro, en vez de
 * arrancar "a medias" y fallar de forma confusa mas tarde).
 */
export const validationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().default(3000),
  API_GLOBAL_PREFIX: Joi.string().default('api'),
  ENABLE_SWAGGER: Joi.string().valid('true', 'false').optional(),

  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().default(5432),
  DB_NAME: Joi.string().required(),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().required(),

  JWT_ACCESS_SECRET: Joi.string().min(16).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_SECRET: Joi.string().min(16).required(),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),
  COOKIE_SECRET: Joi.string().min(16).required(),

  CORS_ORIGIN: Joi.string().default('http://localhost:4200'),

  AUTH_RATE_LIMIT_WINDOW_MS: Joi.number().default(900000),
  AUTH_RATE_LIMIT_MAX: Joi.number().default(10),

  ADMIN_SEED_NOMBRE: Joi.string().default('Administrador'),
  // tlds:false porque este correo es solo para el seed inicial en
  // entornos locales/dev (ej. admin@bazarenvivo.local); Joi rechaza
  // por defecto los TLD que no estan en la lista IANA (".local" no lo esta).
  ADMIN_SEED_EMAIL: Joi.string().email({ tlds: { allow: false } }).optional(),
  ADMIN_SEED_PASSWORD: Joi.string().min(8).optional(),
});
