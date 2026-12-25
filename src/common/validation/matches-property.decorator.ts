import {
  registerDecorator,
  type ValidationArguments,
  type ValidationOptions,
} from 'class-validator';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';

/**
 * The value must equal another property of the same object, e.g. a password
 * confirmation: `@MatchesProperty('password') passwordConfirmation`. Fails with
 * PASSWORDS_DO_NOT_MATCH unless `options.message` sets another code.
 */
export function MatchesProperty(property: string, options?: ValidationOptions): PropertyDecorator {
  return (target, propertyName) => {
    registerDecorator({
      name: 'matchesProperty',
      target: target.constructor,
      propertyName: String(propertyName),
      constraints: [property],
      options: { message: ValidationErrorCode.PASSWORDS_DO_NOT_MATCH, ...options },
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const [other] = args.constraints as [string];
          return value === (args.object as Record<string, unknown>)[other];
        },
      },
    });
  };
}
