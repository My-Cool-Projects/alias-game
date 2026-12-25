/**
 * One cookie from a raw `Cookie` header (RFC 6265 §5.4), without
 * cookie-parser. The first occurrence wins: browsers send the cookie with
 * the most specific path first. Values are percent-decoded, as Express's
 * `res.cookie()` encodes them; a malformed encoding counts as no cookie.
 */
export function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) {
    return undefined;
  }
  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator === -1 || pair.slice(0, separator).trim() !== name) {
      continue;
    }
    try {
      return decodeURIComponent(pair.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}
