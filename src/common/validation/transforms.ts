import { normalizeEmail } from '../utils/normalize.js';

/** class-transformer transforms for request bodies; non-strings pass through to validation. */
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const toNormalizedEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? normalizeEmail(value) : value;
