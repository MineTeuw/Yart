import { normalizeAccountName } from "./account";

/**
 * Browser-side session helpers.
 *
 * Yart+ and checkout state used to live in plain `yart_plus_key` /
 * `yart_purchase_id` slots, so a second account created in the same browser
 * inherited the first account's Yart+ key and "payment approved" screen.
 * Everything is now scoped to the signed-in account, with a separate bucket
 * for guest checkouts.
 */

const ACCOUNT_KEY = "yart_account";
const PLUS_PREFIX = "yart_plus:";
const PURCHASE_KEY = "yart_purchase";
const LEGACY_PLUS_KEY = "yart_plus_key";
const LEGACY_PLUS_OWNER = "yart_plus_owner";
const LEGACY_PURCHASE_ID = "yart_purchase_id";
const LEGACY_PURCHASE_TOKEN = "yart_purchase_token";

export const GUEST_OWNER = "guest";

export interface BrowserAccount {
  name: string;
  key: string;
  minecraft?: string;
}

export interface StoredPurchase {
  id: string;
  token: string;
  owner: string;
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function readAccount(): BrowserAccount | null {
  const parsed = readJson<BrowserAccount>(ACCOUNT_KEY);
  if (!parsed || typeof parsed.name !== "string" || typeof parsed.key !== "string") return null;
  return parsed;
}

export function writeAccount(account: BrowserAccount): void {
  localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account));
}

export function clearAccount(): void {
  localStorage.removeItem(ACCOUNT_KEY);
}

export function ownerOf(name: string): string {
  return normalizeAccountName(name) || GUEST_OWNER;
}

export function currentOwner(): string {
  const account = readAccount();
  return account ? ownerOf(account.name) : GUEST_OWNER;
}

export function readPlusKey(owner: string): string | null {
  const direct = (localStorage.getItem(`${PLUS_PREFIX}${owner}`) || "").trim().toUpperCase();
  if (direct) return direct;

  // Migrate a key saved before ownership tracking, but only when the record
  // actually names this account. Ownerless legacy keys are ignored.
  const legacy = (localStorage.getItem(LEGACY_PLUS_KEY) || "").trim().toUpperCase();
  const legacyOwner = (localStorage.getItem(LEGACY_PLUS_OWNER) || "").trim();
  if (legacy && legacyOwner && legacyOwner === owner) {
    localStorage.setItem(`${PLUS_PREFIX}${owner}`, legacy);
    localStorage.removeItem(LEGACY_PLUS_KEY);
    localStorage.removeItem(LEGACY_PLUS_OWNER);
    return legacy;
  }
  return null;
}

/**
 * Removes a pre-ownership Yart+ key from the shared legacy slot and returns it
 * so the caller can validate it before re-saving it for a specific account.
 */
export function takeLegacyPlusKey(): string | null {
  const legacy = (localStorage.getItem(LEGACY_PLUS_KEY) || "").trim().toUpperCase();
  localStorage.removeItem(LEGACY_PLUS_KEY);
  localStorage.removeItem(LEGACY_PLUS_OWNER);
  return legacy || null;
}

export function savePlusKey(owner: string, key: string): void {
  localStorage.setItem(`${PLUS_PREFIX}${owner}`, key.trim().toUpperCase());
  localStorage.removeItem(LEGACY_PLUS_KEY);
  localStorage.removeItem(LEGACY_PLUS_OWNER);
}

export function forgetPlusKey(owner: string): void {
  localStorage.removeItem(`${PLUS_PREFIX}${owner}`);
}

export function readPurchase(owner: string): StoredPurchase | null {
  const stored = readJson<StoredPurchase>(PURCHASE_KEY);
  if (
    stored &&
    typeof stored.id === "string" &&
    typeof stored.token === "string" &&
    stored.owner === owner
  ) {
    return stored;
  }
  return null;
}

export function savePurchase(purchase: StoredPurchase): void {
  localStorage.setItem(PURCHASE_KEY, JSON.stringify(purchase));
}

export function clearPurchase(): void {
  localStorage.removeItem(PURCHASE_KEY);
}

/** Removes checkout state from before ownership tracking. */
export function clearLegacyCheckoutState(): void {
  localStorage.removeItem(LEGACY_PURCHASE_ID);
  localStorage.removeItem(LEGACY_PURCHASE_TOKEN);
}

/**
 * A brand new account should never inherit the previous account's key or
 * approved checkout. Guests keep their own bucket.
 */
export function resetForNewAccount(): void {
  clearPurchase();
  clearLegacyCheckoutState();
  forgetPlusKey(GUEST_OWNER);
  localStorage.removeItem(LEGACY_PLUS_KEY);
  localStorage.removeItem(LEGACY_PLUS_OWNER);
}
