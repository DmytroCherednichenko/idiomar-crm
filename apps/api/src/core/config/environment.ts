import 'reflect-metadata';
import { Expose, plainToInstance } from 'class-transformer';
import { IsEnum, IsInt, IsString, Matches, Max, Min, validateSync } from 'class-validator';

export enum NodeEnvironment {
  Development = 'development',
  Test = 'test',
  Production = 'production',
}

/**
 * Every environment variable the API reads, with its type and default.
 * The app refuses to start when one is missing or malformed (see validateEnvironment).
 * Keep apps/api/.env.example in step with this class.
 */
export class EnvironmentVariables {
  @IsEnum(NodeEnvironment)
  @Expose()
  NODE_ENV: NodeEnvironment = NodeEnvironment.Development;

  @IsInt()
  @Min(1)
  @Max(65535)
  @Expose()
  PORT: number = 3000;

  /** PostgreSQL connection string. No default: a missing value must stop startup. */
  @Matches(/^postgres(ql)?:\/\/\S+$/, {
    message: 'DATABASE_URL must be a postgresql:// connection string',
  })
  @Expose()
  DATABASE_URL: string;

  /**
   * Origins allowed to call the API from a browser, comma-separated
   * (e.g. the Angular dev server, or the staging SPA's URL).
   */
  @IsString()
  @Expose()
  CORS_ORIGIN: string = 'http://localhost:4200';
}

export type Environment = EnvironmentVariables;

/**
 * Validates process.env at startup (ConfigModule's `validate` hook). Throws one error that lists
 * every invalid variable, so a misconfigured deploy fails at boot instead of on the first request.
 */
export function validateEnvironment(raw: Record<string, unknown>): EnvironmentVariables {
  // Implicit conversion turns strings such as PORT=3000 into the declared types. Only the
  // declared (@Expose) variables are kept: ConfigService serves exactly what this returns.
  const environment = plainToInstance(EnvironmentVariables, raw, {
    enableImplicitConversion: true,
    excludeExtraneousValues: true,
    exposeDefaultValues: true,
  });
  const errors = validateSync(environment, { skipMissingProperties: false });
  if (errors.length > 0) {
    const problems = errors.flatMap((error) => Object.values(error.constraints ?? {}));
    throw new Error(`Invalid environment configuration:\n  - ${problems.join('\n  - ')}`);
  }
  return environment;
}

/** The allowed CORS origins (the comma-separated CORS_ORIGIN value) as a list. */
export function corsOrigins(value: string): string[] {
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
