import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import { MatchesProperty } from './matches-property.decorator.js';

class Passwords {
  password!: string;

  @MatchesProperty('password')
  passwordConfirmation!: string;
}

const errorsOf = (body: object) => validateSync(plainToInstance(Passwords, body));

describe('MatchesProperty', () => {
  it('accepts equal values', () => {
    expect(errorsOf({ password: 'secret-1', passwordConfirmation: 'secret-1' })).toEqual([]);
  });

  it('refuses different values with PASSWORDS_DO_NOT_MATCH', () => {
    const [error] = errorsOf({ password: 'secret-1', passwordConfirmation: 'secret-2' });

    expect(error.constraints).toEqual({
      matchesProperty: ValidationErrorCode.PASSWORDS_DO_NOT_MATCH,
    });
  });
});
