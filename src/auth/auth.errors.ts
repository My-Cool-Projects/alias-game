import { AuthenticationError } from '@nestjs/authentication';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { AUTH_ERROR_CODES } from './auth.constants.js';

// The message is English text for developers; the frontend shows `code`.

export const emailTaken = () =>
  new ConflictException('Email is already registered', {
    errorCode: AUTH_ERROR_CODES.emailTaken,
  });

/** An unknown or already used link. */
export const tokenInvalid = () =>
  new BadRequestException('The link is invalid or has already been used', {
    errorCode: AUTH_ERROR_CODES.tokenInvalid,
  });

export const tokenExpired = () =>
  new BadRequestException('The link has expired', { errorCode: AUTH_ERROR_CODES.tokenExpired });

export const accountNotFound = () =>
  new NotFoundException('No account with this email', {
    errorCode: AUTH_ERROR_CODES.accountNotFound,
  });

export const alreadyActivated = () =>
  new ConflictException('The account is already activated', {
    errorCode: AUTH_ERROR_CODES.alreadyActivated,
  });

/** A wrong password, or no account with this email: the answer does not say which. */
export const invalidCredentials = () =>
  new UnauthorizedException('Wrong email or password', {
    errorCode: AUTH_ERROR_CODES.invalidCredentials,
  });

export const accountNotActivated = () =>
  new ForbiddenException('The account is not activated yet', {
    errorCode: AUTH_ERROR_CODES.accountNotActivated,
  });

export const accountBlocked = () =>
  new ForbiddenException('The account is blocked', { errorCode: AUTH_ERROR_CODES.accountBlocked });

/**
 * The current password given to change it is wrong. A 400, not a 401: the
 * session is fine, and a 401 would make the client refresh and retry.
 */
export const invalidCurrentPassword = () =>
  new BadRequestException('The current password is wrong', {
    errorCode: AUTH_ERROR_CODES.invalidCurrentPassword,
  });

/** No refresh token cookie, or one that is unknown, expired, already used or revoked. */
export const refreshTokenInvalid = () =>
  new UnauthorizedException('The refresh token is invalid or expired', {
    errorCode: AUTH_ERROR_CODES.refreshTokenInvalid,
  });

// AuthenticationError, not UnauthorizedException: thrown while the guard
// authenticates a request, the guard answers 401 with the code; thrown from a
// handler, the package's interceptor does the same.

/** The account signed in again (another device): this session is over. */
export const sessionReplaced = () =>
  new AuthenticationError('The account signed in on another device', {
    code: AUTH_ERROR_CODES.sessionReplaced,
  });

/** The session was signed out or expired. */
export const sessionEnded = () =>
  new AuthenticationError('The session has ended', { code: AUTH_ERROR_CODES.sessionEnded });
