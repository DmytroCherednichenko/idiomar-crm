/**
 * Types of the API's requests and responses, generated from its OpenAPI document.
 * Import from here, not from schema.d.ts, which is regenerated with `npm run api:types`
 * whenever the API changes (CI fails if it is out of date).
 *
 * Example: `type HealthStatus = ApiSchema<'HealthStatus'>;`
 */
import type { components } from './schema';

/** A schema (DTO) of the API by name. */
export type ApiSchema<Name extends keyof components['schemas']> = components['schemas'][Name];

/**
 * The body of every error response. Switch on `code` (stable, e.g. `LESSON_OVERLAP`) to choose
 * the message to show; `message` is English text for developers. Instants are ISO 8601 UTC
 * strings and money is a string with two decimals ("45.00").
 */
export type ApiError = ApiSchema<'ApiError'>;
