/**
 * A SQL list of string literals for CHECK constraints: ['a', 'b'] -> `'a', 'b'`.
 * For constant values from the code only, never for user input.
 */
export function sqlStringList(values: readonly string[]): string {
  return values.map((value) => `'${value.replaceAll("'", "''")}'`).join(', ');
}
