import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, Logger } from '@nestjs/common';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log'],
  });
  const config = app.get(ConfigService);

  const globalPrefix = config.get<string>('apiGlobalPrefix', 'api');
  app.setGlobalPrefix(globalPrefix);

  // --- Seguridad de cabeceras HTTP ---
  app.use(helmet());

  // --- Cookies firmadas (refresh token httpOnly) ---
  app.use(cookieParser(config.getOrThrow<string>('cookieSecret')));

  // --- CORS: solo el origen del frontend, con soporte de cookies ---
  app.enableCors({
    origin: config.get<string[]>('corsOrigin'),
    credentials: true,
  });

  // --- Rate limiting de fuerza bruta sobre login/refresh ---
  const authLimiter = rateLimit({
    windowMs: config.get<number>('authRateLimit.windowMs'),
    limit: config.get<number>('authRateLimit.max'),
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Demasiados intentos. Espera unos minutos e intenta de nuevo.' },
  });
  app.use(`/${globalPrefix}/auth/login`, authLimiter);
  app.use(`/${globalPrefix}/auth/refresh`, authLimiter);

  // --- Validacion global de DTOs: rechaza campos no declarados ---
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // --- Documentacion Swagger (uso interno; desactivable con ENABLE_SWAGGER=false) ---
  if (config.get<boolean>('enableSwagger')) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Bazar en Vivo - API')
      .setDescription('API de productos, clientes, pedidos, pagos y lives')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${globalPrefix}/docs`, app, document);
  }

  const port = config.get<number>('port', 3000);
  await app.listen(port, '0.0.0.0');
  Logger.log(`Backend escuchando en el puerto ${port} (prefijo /${globalPrefix})`, 'Bootstrap');
}

await bootstrap();
