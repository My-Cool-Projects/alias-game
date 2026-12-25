/** A class-transformer @Transform() function; non-strings usually pass through to validation. */
export type ValueTransform = (params: { value: unknown }) => unknown;
