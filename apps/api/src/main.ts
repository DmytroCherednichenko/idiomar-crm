import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import { corsOrigins, Environment, NodeEnvironment } from './core/config/environment.js';
import { setupOpenApi } from './core/openapi/openapi.js';

async function bootstrap() {
  // Configuration (apps/api/.env and the environment) is loaded and validated by AppConfigModule.
  // forceCloseConnections: on shutdown (Ctrl+C, a deploy), close open keep-alive connections,
  // such as a browser tab's, instead of waiting for them, which would keep the process alive.
  const app = await NestFactory.create(AppModule, { forceCloseConnections: true });
  const config = app.get<ConfigService<Environment, true>>(ConfigService);

  app.enableCors({ origin: corsOrigins(config.get('CORS_ORIGIN', { infer: true })) });
  app.enableShutdownHooks();
  // The API map is for development and staging only; production does not serve it.
  if (config.get('NODE_ENV', { infer: true }) !== NodeEnvironment.Production) {
    setupOpenApi(app);
  }

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
