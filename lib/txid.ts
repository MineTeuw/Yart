export function validateTxid(coinId: string, txid: string): string | null {
  const value = txid.trim();
  if (!value) return "Paste your transaction ID.";
  if (coinId === "btc" || coinId === "ltc") {
    if (!/^[a-fA-F0-9]{64}$/.test(value)) {
      return "That does not look like a valid transaction ID. It should be 64 hex characters.";
    }
    return null;
  }
  if (coinId === "eth") {
    if (!/^(0x)?[a-fA-F0-9]{64}$/.test(value)) {
      return "That does not look like a valid Ethereum transaction hash. It should be 0x followed by 64 hex characters.";
    }
    return null;
  }
  if (coinId === "sol") {
    if (!/^[1-9A-HJ-NP-Za-km-z]{64,100}$/.test(value)) {
      return "That does not look like a valid Solana signature.";
    }
    return null;
  }
  return "Unsupported payment network.";
}
