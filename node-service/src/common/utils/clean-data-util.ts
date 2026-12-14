//src\common\utils\clean-data-util.ts
/**
 * Generic helper to clean data before sending to Prisma (or repository)
 * - Removes `undefined` values
 * - Preserves other types (number, boolean, Date, null, etc.)
 */
export function cleanData<T extends Record<string, any>>(data: T): Partial<T> {
  const result: Record<string, unknown> = {};

  for (const [key, value] of Object.entries<unknown>(data)) {
    if (value === undefined) {
      continue;
    }

    result[key] = value;
  }

  return result as Partial<T>;
}
