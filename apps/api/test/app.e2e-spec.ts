import { Body, Controller, Get, INestApplication, Module, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsOptional, IsString } from 'class-validator';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { setupOpenApi } from '../src/core/openapi/openapi.js';
import { IsInstant } from '../src/core/time/validators.js';
import { Prisma } from '../src/generated/prisma/client.js';

// The API conventions of #8, through the real AppModule: validation, error shape,
// instants, money, health check and the OpenAPI document.

class EchoLessonDto {
  @IsInstant()
  startTime: Date;

  @IsOptional()
  @IsString()
  note?: string;
}

/** Test-only routes that exercise the global pipe, interceptor and filter. */
@Controller('conventions')
class ConventionsController {
  @Post('lessons')
  echo(@Body() body: EchoLessonDto) {
    return { startTime: body.startTime, receivedDate: body.startTime instanceof Date };
  }

  @Get('money')
  money() {
    return { amountDue: new Prisma.Decimal('40'), credit: new Prisma.Decimal('12.5') };
  }
}

@Module({ controllers: [ConventionsController] })
class ConventionsModule {}

describe('API conventions (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, ConventionsModule],
    }).compile();
    app = moduleRef.createNestApplication();
    setupOpenApi(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const http = () => request(app.getHttpServer());

  it('GET /health answers ok when the database is reachable', async () => {
    await http().get('/health').expect(200, { status: 'ok' });
  });

  it('accepts an instant with an offset, hands the handler a Date and answers in UTC', async () => {
    const response = await http()
      .post('/conventions/lessons')
      .send({ startTime: '2026-12-11T10:00:00-03:00' })
      .expect(201);

    expect(response.body).toEqual({ startTime: '2026-12-11T13:00:00.000Z', receivedDate: true });
  });

  it('rejects invalid input with VALIDATION_FAILED and one detail per field', async () => {
    const response = await http()
      .post('/conventions/lessons')
      .send({ startTime: '2026-12-11T10:00', note: 7, status: 'paid' })
      .expect(400);

    expect(response.body).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'VALIDATION_FAILED',
      message: 'The request is invalid.',
      details: expect.arrayContaining([
        { field: 'status', issue: 'property status should not exist' },
        {
          field: 'startTime',
          issue:
            'startTime must be an ISO 8601 date-time with an offset, e.g. 2026-12-11T13:00:00Z',
        },
        { field: 'note', issue: 'note must be a string' },
      ]) as unknown,
    });
    expect(response.body.details).toHaveLength(3);
  });

  it('answers malformed JSON with the error shape', async () => {
    const response = await http()
      .post('/conventions/lessons')
      .set('Content-Type', 'application/json')
      .send('{"startTime":')
      .expect(400);

    expect(response.body).toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
  });

  it('answers an unknown route with the error shape', async () => {
    const response = await http().get('/no-such-route').expect(404);
    expect(response.body).toMatchObject({ statusCode: 404, error: 'Not Found', code: 'NOT_FOUND' });
  });

  it('sends money as strings with two decimals', async () => {
    await http().get('/conventions/money').expect(200, { amountDue: '40.00', credit: '12.50' });
  });

  it('serves the OpenAPI document with the bearer scheme and the error schema', async () => {
    const response = await http().get('/docs-json').expect(200);
    const document = response.body as {
      paths: Record<string, unknown>;
      components: { securitySchemes: Record<string, unknown>; schemas: Record<string, unknown> };
    };

    expect(document.paths).toHaveProperty('/health');
    expect(document.components.securitySchemes).toHaveProperty('bearer');
    expect(document.components.schemas).toHaveProperty('ApiError');
  });
});
