import { Module } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AllExceptionsFilter } from './all-exceptions.filter.js';
import { DecimalSerializationInterceptor } from './decimal-serialization.interceptor.js';
import { createValidationPipe } from './validation.js';

/**
 * The API's request and response conventions, applied to every route:
 * input validation (ValidationPipe), money serialization, and the error shape.
 * Registered as providers rather than in main.ts, so e2e tests that import this module
 * get exactly the behaviour of the running app.
 */
@Module({
  providers: [
    { provide: APP_PIPE, useFactory: createValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: DecimalSerializationInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class HttpConventionsModule {}
