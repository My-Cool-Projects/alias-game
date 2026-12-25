import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import type { ErrorResponseBody } from '../types/http.types.js';

/** OpenAPI schema of one item of `details` for VALIDATION_FAILED. */
export class FieldValidationErrorDto {
  @ApiProperty({ description: 'Property path in the request.', example: 'email' })
  field!: string;

  @ApiProperty({ enum: ValidationErrorCode, enumName: 'ValidationErrorCode' })
  code!: ValidationErrorCode;
}

/** OpenAPI schema of every error response (see ApiExceptionFilter). */
export class ErrorResponseDto implements ErrorResponseBody {
  @ApiProperty({ example: 400 })
  statusCode!: number;

  @ApiProperty({
    description: 'Stable UPPER_SNAKE code; the frontend translates it.',
    example: 'VALIDATION_FAILED',
  })
  code!: string;

  @ApiProperty({ description: 'English text for developers.', example: 'Validation failed' })
  message!: string;

  @ApiPropertyOptional({
    description: 'For VALIDATION_FAILED: one item per failed rule.',
    type: [FieldValidationErrorDto],
  })
  details?: FieldValidationErrorDto[];
}
