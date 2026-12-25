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

export const nicknameTaken = () =>
  new ConflictException('Nickname is already taken', {
    errorCode: AUTH_ERROR_CODES.nicknameTaken,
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
