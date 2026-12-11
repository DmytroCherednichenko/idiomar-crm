import { ConfigModule } from '@nestjs/config';
import { validateEnvironment } from './environment.js';

/**
 * Loads apps/api/.env (variables already in the environment win) and validates it at startup.
 * Global, so any provider can inject `ConfigService<Environment, true>`.
 */
export const AppConfigModule = ConfigModule.forRoot({
  isGlobal: true,
  cache: true,
  validate: validateEnvironment,
});
