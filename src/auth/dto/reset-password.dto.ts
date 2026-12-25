import { ActivateDto } from './activate.dto.js';

/** The same fields as activation: the token from the link and the new password twice. */
export class ResetPasswordDto extends ActivateDto {}
