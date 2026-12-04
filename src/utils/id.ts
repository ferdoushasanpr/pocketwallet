/**
 * Generates a collision-resistant unique identifier suitable for offline SQLite PKs.
 */
export function generateId(prefix = 'id'): string {
  const ts = Date.now().toString(36);
  const randA = Math.floor(Math.random() * 0xffffffff)
    .toString(36)
    .padStart(6, '0');
  const randB = Math.floor(Math.random() * 0xffffffff)
    .toString(36)
    .padStart(6, '0');
  return `${prefix}_${ts}_${randA}${randB}`;
}
