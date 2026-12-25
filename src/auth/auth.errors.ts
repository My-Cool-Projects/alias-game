import {
  BadRequestException,
  ConflictException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';

/**
 * Machine-readable reasons, sent as `errorCode` next to Nest's default error
 * body (`statusCode`, `error`, `message`), so the frontend can tell errors
 * apart without parsing `message`.
 */
export const AUTH_ERROR_CODES = {
  emailTaken: 'email_taken',
  nicknameTaken: 'nickname_taken',
  tokenInvalid: 'token_invalid',
  tokenExpired: 'token_expired',
  accountNotFound: 'account_not_found',
  alreadyActivated: 'already_activated',
} as const;
export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];

type HttpExceptionClass = new (response: string | object) => HttpException;

/** Nest's body for `Exception(message)`, plus `errorCode`. */
function withCode(
  Exception: HttpExceptionClass,
  errorCode: AuthErrorCode,
  message: string,
): HttpException {
  const body = new Exception(message).getResponse() as object;
  return new Exception({ ...body, errorCode });
}

export const emailTaken = () =>
  withCode(ConflictException, AUTH_ERROR_CODES.emailTaken, 'Email is already registered');

export const nicknameTaken = () =>
  withCode(ConflictException, AUTH_ERROR_CODES.nicknameTaken, 'Nickname is already taken');

/** An unknown or already used link. */
export const tokenInvalid = () =>
  withCode(
    BadRequestException,
    AUTH_ERROR_CODES.tokenInvalid,
    'The link is invalid or has already been used',
  );

export const tokenExpired = () =>
  withCode(BadRequestException, AUTH_ERROR_CODES.tokenExpired, 'The link has expired');

export const accountNotFound = () =>
  withCode(NotFoundException, AUTH_ERROR_CODES.accountNotFound, 'No account with this email');

export const alreadyActivated = () =>
  withCode(
    ConflictException,
    AUTH_ERROR_CODES.alreadyActivated,
    'The account is already activated',
  );
