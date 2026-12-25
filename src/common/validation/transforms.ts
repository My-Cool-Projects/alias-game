import type { ValueTransform } from '../types/validation.types.js';
import { normalizeEmail } from '../utils/normalize.js';

/** class-transformer transforms for request bodies; non-strings pass through to validation. */
export const trimString: ValueTransform = ({ value }) =>
  typeof value === 'string' ? value.trim() : value;

export const toNormalizedEmail: ValueTransform = ({ value }) =>
  typeof value === 'string' ? normalizeEmail(value) : value;
