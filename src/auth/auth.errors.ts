import { ConflictException } from '@nestjs/common';

/**
 * Machine-readable reasons, sent as `errorCode` next to Nest's default error
 * body, so the frontend can tell errors apart without parsing `message`.
 */
export const AUTH_ERROR_CODES = {
  emailTaken: 'email_taken',
  nicknameTaken: 'nickname_taken',
} as const;
export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[keyof typeof AUTH_ERROR_CODES];

/** 409 with the default body plus `errorCode`. */
export function conflict(errorCode: AuthErrorCode, message: string): ConflictException {
  return new ConflictException({ statusCode: 409, error: 'Conflict', message, errorCode });
}

export const emailTaken = (): ConflictException =>
  conflict(AUTH_ERROR_CODES.emailTaken, 'Email is already registered');

export const nicknameTaken = (): ConflictException =>
  conflict(AUTH_ERROR_CODES.nicknameTaken, 'Nickname is already taken');
