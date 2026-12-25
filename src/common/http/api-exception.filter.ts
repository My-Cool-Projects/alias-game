import { STATUS_CODES } from 'node:http';

import {
  Catch,
  HttpException,
  HttpStatus,
  IntrinsicException,
  Logger,
  type ArgumentsHost,
} from '@nestjs/common';
import { BaseExceptionFilter, type HttpAdapterHost } from '@nestjs/core';

import { ErrorCode } from '../enums/error-code.enum.js';
import type { ErrorResponseBody } from '../types/http.types.js';

/** The code of an error that sets none, by HTTP status. */
const CODE_BY_STATUS: Partial<Record<number, ErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.BAD_REQUEST,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
  [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
  [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
  [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.PAYLOAD_TOO_LARGE,
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: ErrorCode.UNSUPPORTED_MEDIA_TYPE,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.TOO_MANY_REQUESTS,
  [HttpStatus.SERVICE_UNAVAILABLE]: ErrorCode.SERVICE_UNAVAILABLE,
};

const INTERNAL_ERROR_MESSAGE = 'Internal server error';

/**
 * Answers every HTTP error with one body: `{ statusCode, code, message, details? }`.
 *
 * - HttpException: `code` is its `errorCode` (`new ConflictException(message,
 *   { errorCode })`), upper-cased, since packages send theirs in snake_case
 *   (@nestjs/authentication's `missing_credentials`); else the code of its
 *   status. `details` comes from an object body (`{ message, details }`).
 * - Errors of Express middleware (invalid JSON, a body over the limit): the
 *   code of their status.
 * - Anything else is a 500 INTERNAL_ERROR without details, logged with its
 *   message and stack only: error objects can carry query parameters or other
 *   user data in their own fields.
 *
 * HTTP only: bind it with `app.useGlobalFilters()` (gateways keep their own).
 */
@Catch()
export class ApiExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('ExceptionsHandler');

  constructor(private readonly adapterHost: HttpAdapterHost) {
    super(adapterHost.httpAdapter);
  }

  override catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const response: unknown = host.switchToHttp().getResponse();
    if (httpAdapter.isHeadersSent(response)) {
      // Too late for a body: Nest's filter closes the response.
      super.catch(exception, host);
      return;
    }
    const body = this.bodyOf(exception);
    httpAdapter.reply(response, body, body.statusCode);
  }

  private bodyOf(exception: unknown): ErrorResponseBody {
    if (exception instanceof HttpException) {
      return this.bodyOfHttpException(exception);
    }
    if (this.isHttpError(exception)) {
      const statusCode = exception.statusCode;
      return { statusCode, code: codeOf(statusCode), message: this.getHttpErrorMessage(exception) };
    }
    this.logUnknown(exception);
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: ErrorCode.INTERNAL_ERROR,
      message: INTERNAL_ERROR_MESSAGE,
    };
  }

  private bodyOfHttpException(exception: HttpException): ErrorResponseBody {
    const statusCode = exception.getStatus();
    if (statusCode >= 500) {
      this.logUnknown(exception);
    }
    const response = exception.getResponse();
    const fields: Record<string, unknown> = typeof response === 'object' ? { ...response } : {};
    const message = typeof response === 'string' ? response : fields.message;
    const errorCode = exception.errorCode ?? fields.errorCode;
    return {
      statusCode,
      code: typeof errorCode === 'string' ? errorCode.toUpperCase() : codeOf(statusCode),
      message: typeof message === 'string' ? message : (STATUS_CODES[statusCode] ?? 'Error'),
      ...(fields.details !== undefined && { details: fields.details }),
    };
  }

  private logUnknown(exception: unknown): void {
    if (exception instanceof IntrinsicException) {
      return;
    }
    if (exception instanceof Error) {
      this.logger.error(`${exception.name}: ${exception.message}`, exception.stack);
    } else {
      this.logger.error(`Non-error value thrown: ${typeof exception}`);
    }
  }
}

function codeOf(statusCode: number): ErrorCode {
  return (
    CODE_BY_STATUS[statusCode] ??
    (statusCode >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.BAD_REQUEST)
  );
}
