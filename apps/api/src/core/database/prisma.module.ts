import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/** Provides PrismaService everywhere. Database errors are mapped by the global exception filter. */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
