import {
  ArgumentsHost,
  ConflictException,
  HttpException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '../../generated/prisma/client.js';
import { AllExceptionsFilter } from './all-exceptions.filter.js';
import { InputValidationException } from './validation.js';

/** Runs the filter and returns what it sent: [body, status]. */
function handle(exception: unknown): [unknown, number] {
  const reply = vi.fn();
  const filter = new AllExceptionsFilter({ httpAdapter: { reply } } as unknown as HttpAdapterHost);
  const host = { switchToHttp: () => ({ getResponse: () => ({}) }) } as ArgumentsHost;
  filter.catch(exception, host);
  const [, body, status] = reply.mock.calls[0] as [unknown, unknown, number];
  return [body, status];
}

describe('AllExceptionsFilter', () => {
  let logError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('derives the code from the status when the exception has none', () => {
    expect(handle(new NotFoundException('Student not found.'))).toEqual([
      { statusCode: 404, error: 'Not Found', code: 'NOT_FOUND', message: 'Student not found.' },
      404,
    ]);
  });

  it('uses the errorCode given when throwing', () => {
    const [body] = handle(
      new ConflictException('Already invited.', { errorCode: 'INVITE_PENDING' }),
    );
    expect(body).toMatchObject({
      statusCode: 409,
      code: 'INVITE_PENDING',
      message: 'Already invited.',
    });
  });

  it('adds the field details of a validation error', () => {
    const details = [{ field: 'startTime', issue: 'startTime must be ...' }];
    expect(handle(new InputValidationException(details))).toEqual([
      {
        statusCode: 400,
        error: 'Bad Request',
        code: 'VALIDATION_FAILED',
        message: 'The request is invalid.',
        details,
      },
      400,
    ]);
  });

  it('joins a list of messages (e.g. from a pipe without our exceptionFactory)', () => {
    const [body] = handle(new HttpException({ message: ['a is wrong', 'b is wrong'] }, 400));
    expect(body).toMatchObject({ code: 'BAD_REQUEST', message: 'a is wrong; b is wrong' });
  });

  it('maps known database errors', () => {
    const error = new Prisma.PrismaClientKnownRequestError('overlap', {
      code: 'P2039',
      clientVersion: '7',
      meta: { driverAdapterError: { cause: { originalCode: '23P01' } } },
    });
    expect(handle(error)).toEqual([
      {
        statusCode: 409,
        error: 'Conflict',
        code: 'LESSON_OVERLAP',
        message: 'The tutor already has a lesson at this time.',
      },
      409,
    ]);
  });

  it('answers unknown errors with a bare 500 and logs them', () => {
    const [body, status] = handle(new Error('connection string postgres://secret@db'));

    expect(status).toBe(500);
    expect(body).toEqual({
      statusCode: 500,
      error: 'Internal Server Error',
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
    });
    expect(logError).toHaveBeenCalled();
  });

  it('hides the message of a 5xx HttpException, which may hold internal details', () => {
    const [body] = handle(new InternalServerErrorException('pool exhausted at db-1:5432'));
    expect(body).toMatchObject({
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
    });
  });
});
