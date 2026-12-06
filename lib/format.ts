import { coinById } from "./config";

export function explorerUrl(coinId: string, txid: string): string | null {
  const coin = coinById(coinId);
  return coin ? coin.explorer(txid) : null;
}

export function shortTxid(txid: string, head = 10, tail = 8): string {
  if (txid.length <= head + tail + 3) return txid;
  return `${txid.slice(0, head)}…${txid.slice(-tail)}`;
}

export function timeAgo(timestamp: number): string {
  const seconds = Math.max(1, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function minutesLeft(timestamp: number): number {
  return Math.max(0, Math.ceil((timestamp - Date.now()) / 60_000));
}
