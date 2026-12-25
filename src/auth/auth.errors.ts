import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { AUTH_ERROR_CODES } from './auth.constants.js';

// The message is English text for developers; the frontend shows `errorCode`.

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
