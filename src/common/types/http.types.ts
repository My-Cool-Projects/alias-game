import type { HttpException } from '@nestjs/common';

/** A Nest HTTP exception class, such as ConflictException or NotFoundException. */
export type HttpExceptionClass = new (response: string | object) => HttpException;
