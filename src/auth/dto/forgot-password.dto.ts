import { IsUserEmail } from '../../users/user.validation.js';

export class ForgotPasswordDto {
  /** Email of the account. */
  @IsUserEmail()
  email!: string;
}
