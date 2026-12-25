/** A random one-time token for links, and the hash to store in its place. */
export interface GeneratedToken {
  /** Goes into the link only; never stored or logged. */
  token: string;
  /** SHA-256 of the token, hex: what the database keeps. */
  hash: string;
}
