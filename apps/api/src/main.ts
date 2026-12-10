<<<<<<< HEAD
=======
// Loads apps/api/.env into process.env (DATABASE_URL, PORT). Configuration handling is #8.
import 'dotenv/config';
>>>>>>> origin/main
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
