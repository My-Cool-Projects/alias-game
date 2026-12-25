import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

import { errorWithCode } from '../common/index.js';
import { AUTH_ERROR_CODES } from './auth.constants.js';

export const emailTaken = () =>
  errorWithCode(ConflictException, AUTH_ERROR_CODES.emailTaken, 'Email is already registered');

export const nicknameTaken = () =>
  errorWithCode(ConflictException, AUTH_ERROR_CODES.nicknameTaken, 'Nickname is already taken');

/** An unknown or already used link. */
export const tokenInvalid = () =>
  errorWithCode(
    BadRequestException,
    AUTH_ERROR_CODES.tokenInvalid,
    'The link is invalid or has already been used',
  );

export const tokenExpired = () =>
  errorWithCode(BadRequestException, AUTH_ERROR_CODES.tokenExpired, 'The link has expired');

export const accountNotFound = () =>
  errorWithCode(NotFoundException, AUTH_ERROR_CODES.accountNotFound, 'No account with this email');

export const alreadyActivated = () =>
  errorWithCode(
    ConflictException,
    AUTH_ERROR_CODES.alreadyActivated,
    'The account is already activated',
  );
