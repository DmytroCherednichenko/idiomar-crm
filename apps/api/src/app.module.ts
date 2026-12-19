import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { configuration } from './core/config/configuration.js';
import { PrismaModule } from './core/database/prisma.module.js';
import { HealthModule } from './core/health/health.module.js';
import { HttpConventionsModule } from './core/http/http-conventions.module.js';

@Module({
  imports: [
    PrismaModule,
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    HttpConventionsModule,
    HealthModule,
  ],
})
export class AppModule {}
