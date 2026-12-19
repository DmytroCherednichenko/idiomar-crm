// Loads apps/api/.env into process.env before anything reads it.
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import type { AppConfig } from './core/config/configuration.js';
import { setupOpenApi } from './core/openapi/openapi.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: config.get('corsOrigins', { infer: true }) });
  // The API map (/docs) is for development and staging only; production does not serve it.
  if (process.env.NODE_ENV !== 'production') {
    setupOpenApi(app);
  }

  await app.listen(config.get('port', { infer: true }));
}
await bootstrap();
