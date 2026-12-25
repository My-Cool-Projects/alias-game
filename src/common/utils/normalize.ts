/** How emails are stored and compared: trimmed and lower-cased. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Value of users.nicknameNorm for a nickname: nicknames are unique regardless of case. */
export function normalizeNickname(nickname: string): string {
  return nickname.toLowerCase();
}
