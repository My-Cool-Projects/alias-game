import { IsUserEmail } from '../../users/user.validation.js';

export class ResendActivationDto {
  /** Email the account was registered with. */
  @IsUserEmail()
  email!: string;
}
