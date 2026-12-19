import { z } from 'zod';

/**
 * Environment variables the API needs, validated once at startup.
 * If something is missing or malformed the app refuses to boot with a clear message,
 * instead of failing later in the middle of a request.
 */
const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

    CORS_ORIGIN: z.string().default('http://localhost:4200'),

    JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
    JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(3600),

    REGISTRATION_MODE: z.enum(['open', 'code']).default('code'),
    REGISTRATION_CODE: z
      .string()
      .min(8, 'REGISTRATION_CODE must be at least 8 characters')
      .optional(),
  })
  .superRefine((env, ctx) => {
    if (env.REGISTRATION_MODE === 'code' && !env.REGISTRATION_CODE) {
      ctx.addIssue({
        code: 'custom',
        path: ['REGISTRATION_CODE'],
        message: 'REGISTRATION_CODE is required when REGISTRATION_MODE is "code"',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues
      .map((i) => `  - ${i.path.join('.') || '(env)'}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${problems}`);
  }
  return result.data;
}
