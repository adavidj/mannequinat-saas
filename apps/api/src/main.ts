import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ValidationPipe } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module';
import { AppConfigService } from './config/app-config.service';
import { securityHeadersMiddleware } from './config/security-headers';
import { AlertsService } from './observability/alerts.service';
import { ObservabilityExceptionFilter } from './observability/observability-exception.filter';
import { createRequestLoggingMiddleware } from './observability/request-logging.middleware';
import { SentryService } from './observability/sentry.service';
import { StructuredLogger } from './observability/structured-logger.service';

async function bootstrap(): Promise<void> {
  // En développement, le `.env` vit à la racine du monorepo. En production, les
  // variables sont fournies par la plateforme : l'absence de fichier est
  // normale et ne doit jamais empêcher le démarrage.
  for (const candidate of [resolve(process.cwd(), '../../.env'), join(process.cwd(), '.env')]) {
    if (existsSync(candidate)) {
      process.loadEnvFile(candidate);
      break;
    }
  }

  // Échouer avant d'ouvrir un port : un secret absent, trop faible ou resté à
  // l'état d'exemple ne doit jamais laisser démarrer une API de production.
  new AppConfigService().validateEnvironment();

  const app = await NestFactory.create(AppModule, { rawBody: true });

  // Journal structuré dès le démarrage, y compris pour les logs de Nest.
  const logger = app.get(StructuredLogger);
  app.useLogger(logger);
  app.use(securityHeadersMiddleware());
  app.use(createRequestLoggingMiddleware(logger));
  app.useGlobalFilters(
    new ObservabilityExceptionFilter(
      app.get(HttpAdapterHost),
      logger,
      app.get(AlertsService),
    ),
  );

  const sentry = app.get(SentryService);
  logger.event('info', 'api_started', {
    port: process.env.API_PORT ?? 3001,
    sentryEnabled: sentry.enabled,
    billingMode: app.get(AppConfigService).billingMode,
    version: process.env.SENTRY_RELEASE ?? 'modelbenin-api@0.1.0',
  });
  // Derrière un reverse proxy (Vercel, Nginx, Caddy), request.ip doit rester fiable
  // pour le rate limiting et le journal d'audit.
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ModelBénin API')
    .setDescription('Documentation technique de l’API ModelBénin.')
    .setVersion('0.1.0')
    .build();
  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, swaggerConfig));

  await app.listen(process.env.API_PORT ?? 3001);
}

void bootstrap();
