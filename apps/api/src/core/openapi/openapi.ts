import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { ApiError, ApiErrorDetail } from '../http/api-error.js';

/** Where Swagger UI is served; the JSON document is at `/docs-json`. */
export const OPENAPI_PATH = 'docs';

/**
 * Builds the OpenAPI document from the controllers and DTOs. DTO properties are read by the
 * @nestjs/swagger CLI plugin (nest-cli.json) at `nest build`, so run this on the built app.
 */
export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('IDIOMAR API')
    .setDescription(
      'CRM for independent language tutors. Instants are ISO 8601 UTC strings; money is a ' +
        'string with two decimals; every error has the ApiError shape.',
    )
    .setVersion('0.1.0')
    // Login (#12) returns a JWT; protected routes add @ApiBearerAuth() next to their guard.
    .addBearerAuth()
    .build();
  return SwaggerModule.createDocument(app, config, { extraModels: [ApiError, ApiErrorDetail] });
}

/** Serves Swagger UI at /docs and the document at /docs-json. Never called in production. */
export function setupOpenApi(app: INestApplication): void {
  SwaggerModule.setup(OPENAPI_PATH, app, () => createOpenApiDocument(app));
}
