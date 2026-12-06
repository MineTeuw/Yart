export const LICENSE_PATTERN = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function normalizeLicenseInput(value: string): string {
  const raw = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 16);

  return raw.match(/.{1,4}/g)?.join("-") ?? "";
}

export function isValidLicense(value: string): boolean {
  return LICENSE_PATTERN.test(value);
}

export function generateLicenseKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  const raw = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return raw.match(/.{1,4}/g)!.join("-");
}

export const PLUS_PATTERN = /^YART-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function normalizePlusInput(value: string): string {
  const raw = value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^YART/, "")
    .slice(0, 12);

  const groups = raw.match(/.{1,4}/g)?.join("-") ?? "";
  return groups ? `YART-${groups}` : "YART-";
}

export function isValidPlusKey(value: string): boolean {
  return PLUS_PATTERN.test(value);
}
