import { ConflictException } from '@nestjs/common';

import { USER_ERROR_CODES } from './user.constants.js';

// The message is English text for developers; the frontend shows `code`.

/** Another account has this nickname, regardless of case. */
export const nicknameTaken = () =>
  new ConflictException('Nickname is already taken', {
    errorCode: USER_ERROR_CODES.nicknameTaken,
  });
