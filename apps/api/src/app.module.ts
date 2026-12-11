import { Module } from '@nestjs/common';
import { AppConfigModule } from './core/config/app-config.module.js';
import { PrismaModule } from './core/database/prisma.module.js';
import { HealthModule } from './core/health/health.module.js';
import { HttpConventionsModule } from './core/http/http-conventions.module.js';

@Module({
  imports: [AppConfigModule, PrismaModule, HttpConventionsModule, HealthModule],
})
export class AppModule {}
