export const ACCOUNT_NAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const ACCOUNT_KEY_PATTERN = /^\d{4}-\d{4}-\d{4}-\d{4}$/;

/** Canonical form used as the storage key for a claimed name. */
export function normalizeAccountName(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidAccountName(value: string): boolean {
  return ACCOUNT_NAME_PATTERN.test(value.trim());
}

/** Keys are numeric; accept pasted keys with spaces or missing hyphens. */
export function normalizeAccountKey(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 16);
  return digits.match(/.{1,4}/g)?.join("-") ?? "";
}

export function isValidAccountKey(value: string): boolean {
  return ACCOUNT_KEY_PATTERN.test(value);
}
