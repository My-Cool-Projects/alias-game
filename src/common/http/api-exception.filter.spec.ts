import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  ImATeapotException,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
  type ArgumentsHost,
} from '@nestjs/common';
import type { HttpAdapterHost } from '@nestjs/core';

import { ApiExceptionFilter } from './api-exception.filter.js';

function setup(headersSent = false) {
  const reply = vi.fn();
  const adapterHost = {
    httpAdapter: { reply, isHeadersSent: () => headersSent, end: vi.fn() },
  } as unknown as HttpAdapterHost;
  const response = {};
  const host = {
    switchToHttp: () => ({ getResponse: () => response }),
    getArgByIndex: () => response,
  } as unknown as ArgumentsHost;
  const filter = new ApiExceptionFilter(adapterHost);
  const end = (adapterHost.httpAdapter as unknown as { end: ReturnType<typeof vi.fn> }).end;
  const catchOnly = (exception: unknown) => filter.catch(exception, host);
  const send = (exception: unknown) => {
    filter.catch(exception, host);
    const [, body, status] = reply.mock.lastCall as [unknown, unknown, number];
    return { body, status };
  };
  return { send, catchOnly, reply, end };
}

describe('ApiExceptionFilter', () => {
  let logError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logError = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses the errorCode of an HttpException as code', () => {
    const { send } = setup();

    expect(
      send(new ConflictException('Email is already registered', { errorCode: 'EMAIL_TAKEN' })),
    ).toEqual({
      status: 409,
      body: { statusCode: 409, code: 'EMAIL_TAKEN', message: 'Email is already registered' },
    });
  });

  it('upper-cases a snake_case errorCode, as packages send it', () => {
    const { send } = setup();

    expect(
      send(new UnauthorizedException('Unauthorized', { errorCode: 'missing_credentials' })).body,
    ).toEqual({ statusCode: 401, code: 'MISSING_CREDENTIALS', message: 'Unauthorized' });
  });

  it('keeps the details of an object body', () => {
    const details = [{ field: 'email', code: 'INVALID_EMAIL' }];
    const { send } = setup();

    expect(
      send(
        new BadRequestException(
          { message: 'Validation failed', details },
          { errorCode: 'VALIDATION_FAILED' },
        ),
      ).body,
    ).toEqual({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      details,
    });
  });

  it('gives an HttpException without a code the code of its status', () => {
    const { send } = setup();

    expect(send(new BadRequestException()).body).toEqual({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'Bad Request',
    });
    expect(send(new ImATeapotException()).body).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('drops other fields of an object body', () => {
    const { send } = setup();

    expect(
      send(new ServiceUnavailableException({ status: 'error', info: { db: 'down' } })).body,
    ).toEqual({ statusCode: 503, code: 'SERVICE_UNAVAILABLE', message: 'Service Unavailable' });
  });

  it('answers an http-errors error (e.g. from body-parser) with its status and message', () => {
    const error = Object.assign(new Error('request entity too large'), {
      statusCode: 413,
      status: 413,
      expose: true,
    });
    const { send } = setup();

    expect(send(error)).toEqual({
      status: 413,
      body: { statusCode: 413, code: 'PAYLOAD_TOO_LARGE', message: 'request entity too large' },
    });
  });

  it('answers an unknown error with INTERNAL_ERROR and logs only its message and stack', () => {
    const error = Object.assign(new Error('duplicate key'), { parameters: ['player@example.com'] });
    const { send } = setup();

    expect(send(error)).toEqual({
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Internal server error' },
    });
    expect(logError).toHaveBeenCalledWith('Error: duplicate key', error.stack);
    expect(JSON.stringify(logError.mock.calls)).not.toContain('player@example.com');
  });

  it('only closes the response once headers are sent', () => {
    const { catchOnly, reply, end } = setup(true);

    catchOnly(new BadRequestException());

    expect(reply).not.toHaveBeenCalled();
    expect(end).toHaveBeenCalled();
  });
});
