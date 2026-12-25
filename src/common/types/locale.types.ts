import type { LOCALES } from '../constants/locales.js';

/** A supported language: en, ru or uk. */
export type Locale = (typeof LOCALES)[number];
