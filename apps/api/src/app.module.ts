import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
<<<<<<< HEAD

@Module({
  imports: [],
=======
import { PrismaModule } from './core/database/prisma.module.js';

@Module({
  imports: [PrismaModule],
>>>>>>> origin/main
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
