import { site, type CoinId } from "./config";

export type PaymentCheck =
  | { ok: true; received: number; symbol: string }
  | { ok: false; pending: boolean; reason: string };

const PRICE_IDS: Record<CoinId, string> = {
  btc: "bitcoin",
  eth: "ethereum",
  ltc: "litecoin",
  sol: "solana",
};

const SYMBOLS: Record<CoinId, string> = { btc: "BTC", eth: "ETH", ltc: "LTC", sol: "SOL" };

let priceCache: { at: number; prices: Partial<Record<CoinId, number>> } | null = null;

async function getJson<T>(url: string, init?: RequestInit, ms = 8000): Promise<T | null> {
  try {
    const response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(ms),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

async function usdPrice(coin: CoinId): Promise<number | null> {
  if (priceCache && Date.now() - priceCache.at < 5 * 60_000) {
    return priceCache.prices[coin] ?? null;
  }
  const ids = Object.values(PRICE_IDS).join(",");
  const payload = await getJson<Record<string, { usd?: number }>>(
    `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
  );
  if (!payload) {
    return priceCache?.prices[coin] ?? null;
  }
  const prices: Partial<Record<CoinId, number>> = {};
  for (const [id, key] of Object.entries(PRICE_IDS) as [CoinId, string][]) {
    const value = payload[key]?.usd;
    if (typeof value === "number" && value > 0) prices[id] = value;
  }
  priceCache = { at: Date.now(), prices };
  return prices[coin] ?? null;
}

/** Minimum acceptable amount, allowing a 3% swing between page load and send. */
async function requiredAmount(coin: CoinId): Promise<number | null> {
  const price = await usdPrice(coin);
  if (!price) return null;
  return (site.priceUsd / price) * 0.97;
}

interface UtxoApiTx {
  status?: { confirmed?: boolean };
  vout?: Array<{ scriptpubkey_address?: string; value?: number }>;
}

async function checkUtxo(api: string, txid: string, address: string, coin: CoinId): Promise<PaymentCheck> {
  const tx = await getJson<UtxoApiTx>(`${api}/tx/${encodeURIComponent(txid)}`);
  if (!tx) {
    return { ok: false, pending: true, reason: "Transaction not found yet" };
  }
  const received = (tx.vout ?? [])
    .filter((output) => output.scriptpubkey_address === address)
    .reduce((sum, output) => sum + Number(output.value || 0), 0);

  if (received <= 0) {
    return { ok: false, pending: false, reason: "That transaction did not pay the Yart address" };
  }

  const required = await requiredAmount(coin);
  if (required === null) {
    return { ok: false, pending: true, reason: "Waiting for the price feed" };
  }

  if (received < required) {
    return {
      ok: false,
      pending: false,
      reason: `That transaction sent less than $${site.priceUsd} worth of ${SYMBOLS[coin]}`,
    };
  }

  return { ok: true, received: received / 1e8, symbol: SYMBOLS[coin] };
}

async function checkEth(txid: string, address: string): Promise<PaymentCheck> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "eth_getTransactionByHash",
    params: [txid],
  });

  let tx: { to?: string | null; value?: string } | null = null;
  for (const endpoint of [
    "https://ethereum-rpc.publicnode.com",
    "https://cloudflare-eth.com",
  ]) {
    const payload = await getJson<{ result?: { to?: string | null; value?: string } | null }>(
      endpoint,
      { method: "POST", headers: { "content-type": "application/json" }, body },
    );
    if (payload?.result) {
      tx = payload.result;
      break;
    }
  }

  if (!tx) return { ok: false, pending: true, reason: "Transaction not found yet" };
  if (!tx.to || tx.to.toLowerCase() !== address.toLowerCase()) {
    return { ok: false, pending: false, reason: "That transaction did not pay the Yart address" };
  }

  const received = Number(BigInt(tx.value || "0x0")) / 1e18;
  if (received <= 0) {
    return { ok: false, pending: false, reason: "That transaction sent no ETH" };
  }

  const required = await requiredAmount("eth");
  if (required === null) {
    return { ok: false, pending: true, reason: "Waiting for the price feed" };
  }
  if (received < required) {
    return {
      ok: false,
      pending: false,
      reason: `That transaction sent less than $${site.priceUsd} worth of ETH`,
    };
  }

  return { ok: true, received, symbol: "ETH" };
}

interface SolanaTx {
  meta?: {
    err?: unknown;
    preBalances?: number[];
    postBalances?: number[];
  } | null;
  transaction?: {
    message?: {
      accountKeys?: Array<string | { pubkey?: string }>;
    };
  };
}

async function checkSol(txid: string, address: string): Promise<PaymentCheck> {
  const body = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "getTransaction",
    params: [txid, { encoding: "jsonParsed", commitment: "confirmed", maxSupportedTransactionVersion: 0 }],
  });

  let tx: SolanaTx | null = null;
  for (const endpoint of [
    "https://api.mainnet-beta.solana.com",
    "https://solana-rpc.publicnode.com",
  ]) {
    const payload = await getJson<{ result?: SolanaTx | null }>(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    if (payload?.result) {
      tx = payload.result;
      break;
    }
  }

  if (!tx) return { ok: false, pending: true, reason: "Transaction not found yet" };
  if (tx.meta?.err) {
    return { ok: false, pending: false, reason: "That Solana transaction failed on-chain" };
  }

  const keys = (tx.transaction?.message?.accountKeys ?? []).map((key) =>
    typeof key === "string" ? key : key.pubkey || "",
  );
  const index = keys.indexOf(address);
  const pre = tx.meta?.preBalances?.[index] ?? 0;
  const post = tx.meta?.postBalances?.[index] ?? 0;
  const received = Math.max(0, post - pre) / 1e9;

  if (received <= 0) {
    return { ok: false, pending: false, reason: "That transaction did not pay the Yart address" };
  }

  const required = await requiredAmount("sol");
  if (required === null) {
    return { ok: false, pending: true, reason: "Waiting for the price feed" };
  }
  if (received < required) {
    return {
      ok: false,
      pending: false,
      reason: `That transaction sent less than $${site.priceUsd} worth of SOL`,
    };
  }

  return { ok: true, received, symbol: "SOL" };
}

/** Checks an on-chain transaction against the configured Yart address. */
export async function verifyPayment(
  coin: CoinId,
  txid: string,
  address: string,
): Promise<PaymentCheck> {
  switch (coin) {
    case "btc":
      return checkUtxo("https://blockstream.info/api", txid, address, coin);
    case "ltc":
      return checkUtxo("https://litecoinspace.org/api", txid, address, coin);
    case "eth":
      return checkEth(txid, address);
    case "sol":
      return checkSol(txid, address);
    default:
      return { ok: false, pending: false, reason: "Unknown network" };
  }
}
