import { validateEnv } from './env.validation.js';

export function configuration() {
  const env = validateEnv(process.env);

  return {
    port: env.PORT,
    databaseUrl: env.DATABASE_URL,
    corsOrigins: env.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    jwt: {
      secret: env.JWT_SECRET,
      expiresInSeconds: env.JWT_EXPIRES_IN_SECONDS,
    },
    registration: {
      mode: env.REGISTRATION_MODE,
      code: env.REGISTRATION_CODE ?? null,
    },
  };
}

export type AppConfig = ReturnType<typeof configuration>;
