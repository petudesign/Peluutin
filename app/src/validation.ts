/** A plain object, as read from JSON. Arrays are not records. */
export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

export const optionalString = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

export const optionalNumber = (value: unknown): number | undefined =>
  isFiniteNumber(value) ? value : undefined;

export const oneOf = <T extends string | number>(value: unknown, allowed: readonly T[]): T | undefined =>
  allowed.includes(value as T) ? value as T : undefined;
