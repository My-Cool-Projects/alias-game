import { ApiProperty } from '@nestjs/swagger';

/** The body of a successful sign-in; the refresh token is in a cookie. */
export class AccessTokenDto {
  @ApiProperty({
    description: 'JWT for `Authorization: Bearer <token>`.',
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  accessToken!: string;

  @ApiProperty({ description: 'Seconds until the access token expires.', example: 900 })
  expiresIn!: number;
}
