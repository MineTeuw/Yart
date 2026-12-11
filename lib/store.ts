import { randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { plusBuildName, coinById } from "./config";
import { verifyPayment } from "./payments";
import { normalizeAccountKey, normalizeAccountName } from "./account";
import type {
  ChangelogEntry,
  MemberAccount,
  PublicPurchase,
  PublicTicket,
  Purchase,
  PurchaseStatus,
  SiteSettings,
  Ticket,
  TicketAuthor,
  TicketFile,
  TicketFileMeta,
  TicketMessage,
} from "./types";

const LOCK_MS = 20 * 60 * 1000;
const QUEUE_TTL_MS = 45 * 60 * 1000;
const PROMOTE_LOCK_MS = 5_000;

const PREFIX = "yart:";
const ACTIVE_KEY = `${PREFIX}active`;
const LOCK_KEY = `${PREFIX}lock`;
const QUEUE_KEY = `${PREFIX}queue`;
const INDEX_KEY = `${PREFIX}index`;
const PROMOTE_KEY = `${PREFIX}promote`;
const TICKET_INDEX_KEY = `${PREFIX}tickets`;
const ACCOUNT_INDEX_KEY = `${PREFIX}accounts`;
const CHANGELOG_KEY = `${PREFIX}content:changelog`;
const SETTINGS_KEY = `${PREFIX}content:settings`;
const purchaseKey = (id: string) => `${PREFIX}purchase:${id}`;
const ticketKey = (id: string) => `${PREFIX}ticket:${id}`;
const ticketTokenKey = (token: string) => `${PREFIX}ticket:token:${token}`;
const accountNameKey = (slug: string) => `${PREFIX}account:name:${slug}`;

const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const redis = redisUrl && redisToken ? new Redis({ url: redisUrl, token: redisToken }) : null;

type Mode = "redis" | "file" | "memory";
const mode: Mode = redis ? "redis" : process.env.VERCEL ? "memory" : "file";

interface State {
  purchases: Record<string, Purchase>;
  queue: string[];
  activeId: string | null;
  lockUntil: number;
  promoteUntil: number;
  tickets: Record<string, Ticket>;
  accounts: Record<string, MemberAccount>;
  changelog: ChangelogEntry[];
  settings: SiteSettings;
}

function defaultChangelog(): ChangelogEntry[] {
  return [
    {
      id: "seed-winter-release",
      version: "v1.0.0",
      title: "Winter release",
      body: "Full module suite, ClickGUI, config codes and the new dashboard.",
      date: "Dec 2026",
      createdAt: 1,
    },
    {
      id: "seed-yart-plus",
      version: "Event",
      title: "Yart+ launch",
      body: "Crypto checkout, one-time keys and priority support.",
      date: "Dec 2026",
      createdAt: 0,
    },
  ];
}

function defaultSettings(): SiteSettings {
  return {
    announcement: "",
    announcementEnabled: false,
    checkoutOpen: true,
    updatedAt: 0,
  };
}

const emptyState = (): State => ({
  purchases: {},
  queue: [],
  activeId: null,
  lockUntil: 0,
  promoteUntil: 0,
  tickets: {},
  accounts: {},
  changelog: defaultChangelog(),
  settings: defaultSettings(),
});

const DATA_DIR = path.join(process.cwd(), ".data");
const DATA_FILE = path.join(DATA_DIR, "purchases.json");

let fileChain: Promise<unknown> = Promise.resolve();

async function readFileState(): Promise<State> {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<State>;
    return {
      ...emptyState(),
      ...parsed,
      purchases: parsed.purchases ?? {},
      queue: Array.isArray(parsed.queue) ? parsed.queue : [],
      tickets: parsed.tickets ?? {},
      accounts: parsed.accounts ?? {},
      changelog: Array.isArray(parsed.changelog) ? parsed.changelog : defaultChangelog(),
      settings: parsed.settings ?? defaultSettings(),
    };
  } catch {
    return emptyState();
  }
}

async function writeFileState(state: State): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(state, null, 2), "utf8");
  await fs.rename(tmp, DATA_FILE);
}

function withFileState<T>(fn: (state: State) => Promise<T> | T): Promise<T> {
  const run = fileChain.then(async () => {
    const state = await readFileState();
    const result = await fn(state);
    await writeFileState(state);
    return result;
  });
  fileChain = run.catch(() => undefined);
  return run;
}

const globalKey = Symbol.for("yart.purchase.state");
type GlobalHolder = { state: State; chain: Promise<unknown> };
const globalObject = globalThis as typeof globalThis & { [globalKey]?: GlobalHolder };

if (!globalObject[globalKey]) {
  globalObject[globalKey] = { state: emptyState(), chain: Promise.resolve() };
}

function withMemoryState<T>(fn: (state: State) => Promise<T> | T): Promise<T> {
  const holder = globalObject[globalKey]!;
  const run = holder.chain.then(() => fn(holder.state));
  holder.chain = run.catch(() => undefined);
  return run;
}

function withState<T>(fn: (state: State) => Promise<T> | T): Promise<T> {
  if (mode === "file") return withFileState(fn);
  if (mode === "memory") return withMemoryState(fn);
  throw new Error("withState is only used by local backends");
}

export function getStoreMode(): Mode {
  return mode;
}

async function getPurchase(id: string): Promise<Purchase | null> {
  if (redis) {
    return (await redis.get<Purchase>(purchaseKey(id))) ?? null;
  }
  return withState((state) => state.purchases[id] ?? null);
}

async function savePurchase(purchase: Purchase): Promise<void> {
  if (redis) {
    await redis.set(purchaseKey(purchase.id), JSON.stringify(purchase));
    await redis.sadd(INDEX_KEY, purchase.id);
    return;
  }
  await withState((state) => {
    state.purchases[purchase.id] = purchase;
  });
}

export async function listPurchases(): Promise<Purchase[]> {
  if (redis) {
    const ids = await redis.smembers(INDEX_KEY);
    if (!ids.length) return [];
    const records = await Promise.all(ids.map((id) => redis.get<Purchase>(purchaseKey(id))));
    return records
      .filter((record): record is Purchase => Boolean(record))
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  return withState((state) => Object.values(state.purchases).sort((a, b) => b.createdAt - a.createdAt));
}

async function getActiveId(): Promise<string | null> {
  if (redis) {
    const value = await redis.get<string>(ACTIVE_KEY);
    return value ? String(value) : null;
  }
  return withState((state) => state.activeId);
}

async function setActiveId(id: string | null): Promise<void> {
  if (redis) {
    if (id) await redis.set(ACTIVE_KEY, id);
    else await redis.del(ACTIVE_KEY);
    return;
  }
  await withState((state) => {
    state.activeId = id;
  });
}

async function getLockUntil(): Promise<number> {
  if (redis) {
    const value = await redis.get<string | number>(LOCK_KEY);
    return value ? Number(value) : 0;
  }
  return withState((state) => state.lockUntil);
}

async function tryLock(id: string, until: number): Promise<boolean> {
  if (redis) {
    const ttl = Math.max(1_000, until - Date.now());
    const result = await redis.set(LOCK_KEY, String(until), { nx: true, px: ttl });
    return result === "OK";
  }
  return withState((state) => {
    if (state.lockUntil > Date.now()) return false;
    state.lockUntil = until;
    return true;
  });
}

async function clearLock(): Promise<void> {
  if (redis) {
    await redis.del(LOCK_KEY);
    return;
  }
  await withState((state) => {
    state.lockUntil = 0;
  });
}

async function getQueue(): Promise<string[]> {
  if (redis) {
    return (await redis.lrange<string>(QUEUE_KEY, 0, -1)) ?? [];
  }
  return withState((state) => [...state.queue]);
}

async function pushQueue(id: string): Promise<number> {
  if (redis) {
    await redis.rpush(QUEUE_KEY, id);
    return await redis.llen(QUEUE_KEY);
  }
  return withState((state) => {
    state.queue.push(id);
    return state.queue.length;
  });
}

async function unshiftQueue(id: string): Promise<void> {
  if (redis) {
    await redis.lpush(QUEUE_KEY, id);
    return;
  }
  await withState((state) => {
    state.queue.unshift(id);
  });
}

async function shiftQueue(): Promise<string | null> {
  if (redis) {
    const value = await redis.lpop<string>(QUEUE_KEY);
    return value ? String(value) : null;
  }
  return withState((state) => state.queue.shift() ?? null);
}

async function removeFromQueue(id: string): Promise<void> {
  if (redis) {
    await redis.lrem(QUEUE_KEY, 0, id);
    return;
  }
  await withState((state) => {
    state.queue = state.queue.filter((queued) => queued !== id);
  });
}

async function acquirePromoteLock(): Promise<boolean> {
  if (redis) {
    const result = await redis.set(PROMOTE_KEY, "1", { nx: true, px: PROMOTE_LOCK_MS });
    return result === "OK";
  }
  return withState((state) => {
    if (state.promoteUntil > Date.now()) return false;
    state.promoteUntil = Date.now() + PROMOTE_LOCK_MS;
    return true;
  });
}

async function releasePromoteLock(): Promise<void> {
  if (redis) {
    await redis.del(PROMOTE_KEY);
    return;
  }
  await withState((state) => {
    state.promoteUntil = 0;
  });
}

async function cleanQueue(): Promise<void> {
  const queue = await getQueue();
  if (!queue.length) return;
  const now = Date.now();
  for (const id of queue.slice(0, 25)) {
    const purchase = await getPurchase(id);
    if (!purchase || purchase.status !== "queued" || now - purchase.createdAt > QUEUE_TTL_MS) {
      await removeFromQueue(id);
      if (purchase && purchase.status === "queued") {
        purchase.status = "expired";
        await savePurchase(purchase);
      }
    }
  }
}

async function releaseAndPromote(): Promise<string | null> {
  const gotLock = await acquirePromoteLock();
  if (!gotLock) return null;

  try {
    await setActiveId(null);
    await clearLock();

    while (true) {
      const nextId = await shiftQueue();
      if (!nextId) return null;

      const next = await getPurchase(nextId);
      if (!next || next.status !== "queued") continue;

      const until = Date.now() + LOCK_MS;
      const locked = await tryLock(nextId, until);
      if (!locked) {
        await unshiftQueue(nextId);
        return null;
      }

      next.status = "pending";
      next.expiresAt = until;
      await savePurchase(next);
      await setActiveId(nextId);
      return nextId;
    }
  } finally {
    await releasePromoteLock();
  }
}

async function expireIfNeeded(): Promise<void> {
  const activeId = await getActiveId();
  if (!activeId) return;
  const lockUntil = await getLockUntil();
  if (lockUntil > Date.now()) return;

  const purchase = await getPurchase(activeId);
  if (purchase && purchase.status === "pending") {
    purchase.status = "expired";
    await savePurchase(purchase);
  }
  await releaseAndPromote();
}

function makePlusKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  const raw = Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
  return `YART-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

function makeToken(): string {
  return randomBytes(24).toString("base64url");
}

export function toPublicTicket(
  ticket: Ticket,
  purchase?: Purchase | null,
  options?: { brandFiles?: boolean },
): PublicTicket {
  return {
    id: ticket.id,
    purchaseId: ticket.purchaseId,
    ...(ticket.memberName ? { memberName: ticket.memberName } : {}),
    status: ticket.status,
    subject: ticket.subject,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    messages: ticket.messages,
    files: ticket.files.map(({ id, name, size, createdAt }) => ({
      id,
      name: options?.brandFiles ? plusBuildName : name,
      size,
      createdAt,
    })),
    ...(purchase
      ? {
          coin: purchase.coin,
          plusKey: purchase.plusKey,
        }
      : {}),
    ...(purchase?.contact || ticket.contact
      ? { contact: purchase?.contact ?? ticket.contact }
      : {}),
  };
}


export function toPublicPurchase(purchase: Purchase, position?: number): PublicPurchase {
  return {
    id: purchase.id,
    coin: purchase.coin,
    txid: purchase.txid,
    status: purchase.status,
    createdAt: purchase.createdAt,
    expiresAt: purchase.expiresAt,
    plusKey: purchase.plusKey,
    note: purchase.note,
    ticketId: purchase.ticketId,
    ticketToken: purchase.ticketToken,
    ...(position ? { position } : {}),
  };
}

async function enqueue(purchase: Purchase): Promise<{ state: "queued"; purchase: Purchase; position: number }> {
  purchase.status = "queued";
  purchase.expiresAt = 0;
  await savePurchase(purchase);
  await pushQueue(purchase.id);
  const queue = await getQueue();
  const position = Math.max(1, queue.indexOf(purchase.id) + 1);
  return { state: "queued", purchase, position };
}

export async function createPurchase(input: {
  coin: string;
  txid: string;
  contact?: string;
}): Promise<{ state: "pending" | "queued"; purchase: Purchase; position?: number }> {
  await expireIfNeeded();
  await cleanQueue();

  const now = Date.now();
  const purchase: Purchase = {
    id: randomUUID(),
    coin: input.coin,
    txid: input.txid.trim(),
    contact: input.contact?.trim() || undefined,
    status: "queued",
    createdAt: now,
    expiresAt: 0,
    accessToken: randomBytes(24).toString("base64url"),
  };

  const queue = await getQueue();
  if (queue.length > 0) {
    return await enqueue(purchase);
  }

  const until = now + LOCK_MS;
  const locked = await tryLock(purchase.id, until);
  if (!locked) {
    return await enqueue(purchase);
  }

  purchase.status = "pending";
  purchase.expiresAt = until;
  await savePurchase(purchase);
  await setActiveId(purchase.id);
  return { state: "pending", purchase };
}

export async function getPurchaseStatus(
  id: string,
  token: string,
): Promise<{
  purchase: Purchase;
  position: number;
} | null> {
  if (!token || token.length < 16 || token.length > 128) return null;
  await expireIfNeeded();
  let purchase = await getPurchase(id);
  if (!purchase) return null;
  if (!purchase.accessToken || purchase.accessToken !== token) return null;

  if (purchase.status === "queued") {
    const queue = await getQueue();
    const index = queue.indexOf(id);
    if (index === 0 && !(await getActiveId())) {
      await releaseAndPromote();
      const refreshed = await getPurchase(id);
      if (!refreshed) return null;
      purchase = refreshed;
    }
    const refreshedQueue = await getQueue();
    return {
      purchase,
      position: Math.max(1, refreshedQueue.indexOf(id) + 1),
    };
  }

  return { purchase, position: 0 };
}

export async function getOverview(): Promise<{
  active: boolean;
  activePurchase?: Purchase;
  queueLength: number;
}> {
  await expireIfNeeded();
  const activeId = await getActiveId();
  const activePurchase = activeId ? await getPurchase(activeId) : null;
  const queue = await getQueue();
  return {
    active: Boolean(activePurchase && activePurchase.status === "pending"),
    ...(activePurchase && activePurchase.status === "pending" ? { activePurchase } : {}),
    queueLength: queue.length,
  };
}

export async function getAdminOverview(): Promise<{
  activeId: string | null;
  activePurchase: Purchase | null;
  queue: string[];
  purchases: Purchase[];
  mode: Mode;
}> {
  await expireIfNeeded();
  const [activeId, queue, purchases] = await Promise.all([getActiveId(), getQueue(), listPurchases()]);
  const activePurchase = activeId ? purchases.find((purchase) => purchase.id === activeId) ?? null : null;
  return { activeId, activePurchase, queue, purchases, mode };
}

async function finalizeApproval(purchase: Purchase, note?: string): Promise<Purchase> {
  purchase.status = "approved";
  purchase.reviewedAt = Date.now();
  purchase.plusKey = purchase.plusKey || makePlusKey();
  if (note?.trim()) purchase.note = note.trim();
  const ticket = await createTicketForPurchase(purchase);
  purchase.ticketId = ticket.id;
  purchase.ticketToken = ticket.token;
  await savePurchase(purchase);

  const activeId = await getActiveId();
  if (activeId === purchase.id) {
    await releaseAndPromote();
  } else {
    await removeFromQueue(purchase.id);
  }
  return purchase;
}

export async function reviewPurchase(
  id: string,
  action: "approve" | "reject",
  note?: string,
): Promise<Purchase> {
  const purchase = await getPurchase(id);
  if (!purchase) throw new Error("Purchase not found");
  if (purchase.status === "approved") throw new Error("Purchase is already approved");
  if (purchase.status === "rejected") throw new Error("Purchase is already rejected");

  if (action === "approve") {
    if (purchase.status !== "pending") {
      throw new Error("Only the active pending payment can be approved");
    }
    return finalizeApproval(purchase, note);
  }

  purchase.status = "rejected";
  purchase.reviewedAt = Date.now();
  purchase.note = note?.trim() || "Payment could not be verified";
  await savePurchase(purchase);

  const activeId = await getActiveId();
  if (activeId === id) {
    await releaseAndPromote();
  } else {
    await removeFromQueue(id);
  }
  return purchase;
}

const lastVerifyAt = new Map<string, number>();

/**
 * Looks the transaction up on-chain and approves the order the moment it pays
 * the Yart address. Cheap to call from every status poll because each
 * purchase is only queried once every ten seconds per server instance.
 */
export async function autoVerifyPurchase(
  id: string,
): Promise<{ purchase: Purchase; verified: boolean; rejected: boolean } | null> {
  const purchase = await getPurchase(id);
  if (!purchase) return null;
  if (purchase.status !== "pending" && purchase.status !== "queued") {
    return { purchase, verified: false, rejected: false };
  }

  const coin = coinById(purchase.coin);
  if (!coin || !coin.address.trim()) return { purchase, verified: false, rejected: false };

  const last = lastVerifyAt.get(id) ?? 0;
  if (Date.now() - last < 10_000) return { purchase, verified: false, rejected: false };
  lastVerifyAt.set(id, Date.now());

  const check = await verifyPayment(coin.id, purchase.txid, coin.address);
  if (!check.ok) {
    if (check.pending) {
      if (purchase.note !== check.reason) {
        purchase.note = check.reason;
        await savePurchase(purchase);
      }
      return { purchase, verified: false, rejected: false };
    }

    // The blockchain gave a definitive answer (wrong address, wrong amount or a
    // failed transaction). Close the order immediately so the buyer can submit
    // the real transaction ID and staff can see exactly why it was refused.
    const fresh = await getPurchase(id);
    if (!fresh || (fresh.status !== "pending" && fresh.status !== "queued")) {
      return { purchase: fresh ?? purchase, verified: false, rejected: false };
    }

    fresh.status = "rejected";
    fresh.reviewedAt = Date.now();
    fresh.note = check.reason;
    await savePurchase(fresh);

    const activeId = await getActiveId();
    if (activeId === fresh.id) {
      await releaseAndPromote();
    } else {
      await removeFromQueue(fresh.id);
    }
    lastVerifyAt.delete(id);
    return { purchase: fresh, verified: false, rejected: true };
  }

  // Re-read so two overlapping polls cannot both open a ticket.
  const fresh = await getPurchase(id);
  if (!fresh || (fresh.status !== "pending" && fresh.status !== "queued")) {
    return { purchase: fresh ?? purchase, verified: false, rejected: false };
  }

  const approved = await finalizeApproval(
    fresh,
    `Verified on-chain · ${check.received.toFixed(6)} ${check.symbol}`,
  );
  lastVerifyAt.delete(id);
  return { purchase: approved, verified: true, rejected: false };
}

export async function getPurchaseById(id: string): Promise<Purchase | null> {
  return getPurchase(id);
}

export async function hasPurchaseWithTxid(coin: string, txid: string): Promise<boolean> {
  const purchases = await listPurchases();
  const target = txid.trim().toLowerCase();
  return purchases.some(
    (purchase) =>
      purchase.coin === coin &&
      purchase.txid.toLowerCase() === target &&
      purchase.status !== "rejected" &&
      purchase.status !== "expired",
  );
}

export async function getTicketWithPurchase(
  ticketId: string,
): Promise<{ ticket: Ticket; purchase: Purchase | null } | null> {
  const ticket = await getTicket(ticketId);
  if (!ticket) return null;
  return {
    ticket,
    purchase: ticket.purchaseId ? await getPurchase(ticket.purchaseId) : null,
  };
}

export async function ensureTicketForPurchase(purchase: Purchase): Promise<Purchase> {
  if (purchase.status !== "approved") throw new Error("Only approved orders can open a ticket");
  if (purchase.ticketId && purchase.ticketToken) {
    const existing = await getTicket(purchase.ticketId);
    if (existing) return purchase;
  }
  const ticket = await createTicketForPurchase(purchase);
  purchase.ticketId = ticket.id;
  purchase.ticketToken = ticket.token;
  await savePurchase(purchase);
  return purchase;
}

export async function listTickets(): Promise<Ticket[]> {
  if (redis) {
    const ids = await redis.smembers(TICKET_INDEX_KEY);
    if (!ids.length) return [];
    const records = await Promise.all(ids.map((id) => redis.get<Ticket>(ticketKey(String(id)))));
    return records
      .filter((record): record is Ticket => Boolean(record))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }
  return withState((state) => Object.values(state.tickets).sort((a, b) => b.updatedAt - a.updatedAt));
}

export async function getTicket(id: string): Promise<Ticket | null> {
  if (redis) {
    return (await redis.get<Ticket>(ticketKey(id))) ?? null;
  }
  return withState((state) => state.tickets[id] ?? null);
}

export async function getTicketByToken(token: string): Promise<Ticket | null> {
  if (!token || token.length < 20 || token.length > 200) return null;
  if (redis) {
    const id = await redis.get<string>(ticketTokenKey(token));
    if (!id) return null;
    return (await redis.get<Ticket>(ticketKey(String(id)))) ?? null;
  }
  return withState(
    (state) => Object.values(state.tickets).find((ticket) => ticket.token === token) ?? null,
  );
}

async function saveNewTicket(ticket: Ticket): Promise<Ticket> {
  if (redis) {
    await Promise.all([
      redis.set(ticketKey(ticket.id), JSON.stringify(ticket)),
      redis.set(ticketTokenKey(ticket.token), ticket.id),
      redis.sadd(TICKET_INDEX_KEY, ticket.id),
    ]);
  } else {
    await withState((state) => {
      state.tickets[ticket.id] = ticket;
    });
  }
  return ticket;
}

export async function createTicketForPurchase(purchase: Purchase): Promise<Ticket> {
  const now = Date.now();
  const ticket: Ticket = {
    id: randomUUID(),
    purchaseId: purchase.id,
    token: makeToken(),
    status: "open",
    subject: `Yart+ order · ${purchase.plusKey ?? purchase.id.slice(0, 8)}`,
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: randomUUID(),
        author: "system",
        body: "Payment verified. Your build is ready to download from this page. If anything goes wrong, reply here and staff will help.",
        createdAt: now,
      },
    ],
    files: [],
  };
  return saveNewTicket(ticket);
}

export async function createSupportTicket(input: {
  memberName: string;
  subject: string;
  message: string;
  contact?: string;
}): Promise<Ticket> {
  const now = Date.now();
  const subject = input.subject.trim().slice(0, 100) || "Help request";
  const ticket: Ticket = {
    id: randomUUID(),
    memberName: input.memberName,
    contact: input.contact?.trim() || undefined,
    token: makeToken(),
    status: "open",
    subject: `Support · ${input.memberName} · ${subject}`,
    createdAt: now,
    updatedAt: now,
    messages: [
      {
        id: randomUUID(),
        author: "system",
        body: "Chat opened. A staff member will reply right here — no need to refresh. You can keep the client downloaded from your dashboard while you wait.",
        createdAt: now,
      },
      {
        id: randomUUID(),
        author: "buyer",
        body: input.message.trim().slice(0, 4000),
        createdAt: now + 1,
      },
    ],
    files: [],
  };
  return saveNewTicket(ticket);
}

export async function addTicketMessage(
  ticketId: string,
  author: TicketAuthor,
  body: string,
): Promise<Ticket> {
  const text = body.trim().slice(0, 4000);
  if (!text) throw new Error("Message cannot be empty");
  const message: TicketMessage = {
    id: randomUUID(),
    author,
    body: text,
    createdAt: Date.now(),
  };

  if (redis) {
    const ticket = await redis.get<Ticket>(ticketKey(ticketId));
    if (!ticket) throw new Error("Ticket not found");
    ticket.messages = [...ticket.messages, message].slice(-500);
    ticket.updatedAt = message.createdAt;
    await redis.set(ticketKey(ticketId), JSON.stringify(ticket));
    return ticket;
  }

  return withState((state) => {
    const ticket = state.tickets[ticketId];
    if (!ticket) throw new Error("Ticket not found");
    ticket.messages = [...ticket.messages, message].slice(-500);
    ticket.updatedAt = message.createdAt;
    return ticket;
  });
}

export async function addTicketFile(
  ticketId: string,
  file: TicketFile,
): Promise<Ticket> {
  if (redis) {
    const ticket = await redis.get<Ticket>(ticketKey(ticketId));
    if (!ticket) throw new Error("Ticket not found");
    ticket.files = [...ticket.files, file];
    ticket.updatedAt = file.createdAt;
    await redis.set(ticketKey(ticketId), JSON.stringify(ticket));
    return ticket;
  }

  return withState((state) => {
    const ticket = state.tickets[ticketId];
    if (!ticket) throw new Error("Ticket not found");
    ticket.files = [...ticket.files, file];
    ticket.updatedAt = file.createdAt;
    return ticket;
  });
}

export async function updateTicketStatus(
  ticketId: string,
  status: Ticket["status"],
  author: TicketAuthor,
): Promise<Ticket> {
  const message: TicketMessage = {
    id: randomUUID(),
    author,
    body: status === "closed" ? "Ticket closed by staff." : "Ticket reopened by staff.",
    createdAt: Date.now(),
  };

  if (redis) {
    const ticket = await redis.get<Ticket>(ticketKey(ticketId));
    if (!ticket) throw new Error("Ticket not found");
    ticket.status = status;
    ticket.messages = [...ticket.messages, message].slice(-500);
    ticket.updatedAt = message.createdAt;
    await redis.set(ticketKey(ticketId), JSON.stringify(ticket));
    return ticket;
  }

  return withState((state) => {
    const ticket = state.tickets[ticketId];
    if (!ticket) throw new Error("Ticket not found");
    ticket.status = status;
    ticket.messages = [...ticket.messages, message].slice(-500);
    ticket.updatedAt = message.createdAt;
    return ticket;
  });
}

export async function getTicketFile(
  ticketId: string,
  fileId: string,
): Promise<{ ticket: Ticket; file: TicketFile } | null> {
  const ticket = await getTicket(ticketId);
  if (!ticket) return null;
  const file = ticket.files.find((entry) => entry.id === fileId);
  if (!file) return null;
  return { ticket, file };
}

/* ------------------------------------------------------------------ */
/* Content                                                             */
/* ------------------------------------------------------------------ */

function sortChangelog(entries: ChangelogEntry[]): ChangelogEntry[] {
  return [...entries].sort((a, b) => b.createdAt - a.createdAt);
}

export async function getChangelog(): Promise<ChangelogEntry[]> {
  if (redis) {
    const entries = await redis.get<ChangelogEntry[]>(CHANGELOG_KEY);
    return Array.isArray(entries) ? sortChangelog(entries) : defaultChangelog();
  }
  const entries = await withState((state) => state.changelog);
  return sortChangelog(entries);
}

export async function addChangelogEntry(input: {
  version: string;
  title: string;
  body: string;
  date: string;
}): Promise<ChangelogEntry> {
  const entry: ChangelogEntry = {
    id: randomUUID(),
    version: input.version.trim().slice(0, 24) || "Update",
    title: input.title.trim().slice(0, 80),
    body: input.body.trim().slice(0, 800),
    date: input.date.trim().slice(0, 40) || "Today",
    createdAt: Date.now(),
  };
  if (!entry.title || !entry.body) throw new Error("Title and body are required");

  if (redis) {
    const existing = await getChangelog();
    await redis.set(CHANGELOG_KEY, JSON.stringify([entry, ...existing]));
    return entry;
  }

  return withState((state) => {
    state.changelog = [entry, ...state.changelog];
    return entry;
  });
}

export async function deleteChangelogEntry(id: string): Promise<void> {
  if (redis) {
    const existing = await getChangelog();
    await redis.set(CHANGELOG_KEY, JSON.stringify(existing.filter((entry) => entry.id !== id)));
    return;
  }
  await withState((state) => {
    state.changelog = state.changelog.filter((entry) => entry.id !== id);
  });
}

export async function getSettings(): Promise<SiteSettings> {
  if (redis) {
    const settings = await redis.get<SiteSettings>(SETTINGS_KEY);
    return settings ? { ...defaultSettings(), ...settings } : defaultSettings();
  }
  return withState((state) => ({ ...state.settings }));
}

export async function updateSettings(input: Partial<SiteSettings>): Promise<SiteSettings> {
  const current = await getSettings();
  const next: SiteSettings = {
    ...current,
    ...input,
    announcement: (input.announcement ?? current.announcement).slice(0, 240),
    updatedAt: Date.now(),
  };
  if (redis) {
    await redis.set(SETTINGS_KEY, JSON.stringify(next));
  } else {
    await withState((state) => {
      state.settings = next;
    });
  }
  return next;
}

export async function isCheckoutOpen(): Promise<boolean> {
  const settings = await getSettings();
  return settings.checkoutOpen !== false;
}

export async function getContent(): Promise<{
  changelog: ChangelogEntry[];
  settings: SiteSettings;
}> {
  const [changelog, settings] = await Promise.all([getChangelog(), getSettings()]);
  return { changelog, settings };
}

/* ------------------------------------------------------------------ */
/* Account                                                             */
/* ------------------------------------------------------------------ */

export async function getAccountByLicense(license: string): Promise<{
  plus: boolean;
  plusKey?: string;
  ticketToken?: string;
  ticketId?: string;
}> {
  const normalized = license.trim().toUpperCase();

  // Keys granted from the staff accounts desk live on the account itself.
  const accounts = await listAccounts();
  const granted = accounts.find(
    (account) => account.plusKey && account.plusKey.toUpperCase() === normalized,
  );
  if (granted?.plusKey) {
    return { plus: true, plusKey: granted.plusKey };
  }

  const purchases = await listPurchases();
  const match = purchases.find(
    (purchase) =>
      purchase.status === "approved" &&
      purchase.plusKey &&
      purchase.plusKey.toUpperCase() === normalized,
  );
  if (!match) return { plus: false };
  return {
    plus: true,
    plusKey: match.plusKey,
    ticketToken: match.ticketToken,
    ticketId: match.ticketId,
  };
}

function makeAccountKey(): string {
  const digits = Array.from({ length: 16 }, () => randomInt(0, 10)).join("");
  return digits.match(/.{1,4}/g)!.join("-");
}

function parseStoredAccount(value: unknown): MemberAccount | null {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as MemberAccount;
    } catch {
      return null;
    }
  }
  if (typeof value === "object") return value as MemberAccount;
  return null;
}

function accountKeysMatch(stored: string, provided: string): boolean {
  const a = Buffer.from(stored);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function claimAccount(
  name: string,
  minecraft: string,
): Promise<
  { ok: true; account: MemberAccount } | { ok: false; reason: "taken" | "minecraft-taken" }
> {
  const displayName = name.trim();
  const slug = normalizeAccountName(displayName);
  const mcName = minecraft.trim();

  const existing = await listAccounts();
  if (
    existing.some(
      (account) => account.minecraft && account.minecraft.toLowerCase() === mcName.toLowerCase(),
    )
  ) {
    return { ok: false, reason: "minecraft-taken" };
  }

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const account: MemberAccount = {
      name: displayName,
      slug,
      key: makeAccountKey(),
      minecraft: mcName,
      createdAt: Date.now(),
    };

    if (redis) {
      const created = await redis.set(accountNameKey(slug), JSON.stringify(account), { nx: true });
      if (!created) return { ok: false, reason: "taken" };
      await redis.sadd(ACCOUNT_INDEX_KEY, slug);
      return { ok: true, account };
    }

    const result = await withState((state) => {
      if (state.accounts[slug]) return { ok: false as const, reason: "taken" as const };
      if (Object.values(state.accounts).some((existing) => existing.key === account.key)) {
        return null;
      }
      state.accounts[slug] = account;
      return { ok: true as const, account };
    });

    if (result) return result;
  }

  throw new Error("Could not allocate a unique account key.");
}

export async function loginAccount(name: string, key: string): Promise<MemberAccount | null> {
  const slug = normalizeAccountName(name);
  const provided = normalizeAccountKey(key);
  if (!slug || !provided) return null;

  let account: MemberAccount | null;
  if (redis) {
    account = parseStoredAccount(await redis.get(accountNameKey(slug)));
  } else {
    account = await withState((state) => state.accounts[slug] ?? null);
  }

  if (!account || !accountKeysMatch(account.key, provided)) return null;
  return account;
}

export async function listAccounts(): Promise<MemberAccount[]> {
  if (redis) {
    const slugs = await redis.smembers(ACCOUNT_INDEX_KEY);
    if (!slugs.length) return [];
    const records = await Promise.all(slugs.map((slug) => redis!.get(accountNameKey(slug))));
    return records
      .map(parseStoredAccount)
      .filter((account): account is MemberAccount => Boolean(account))
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  return withState((state) =>
    Object.values(state.accounts)
      .map((account) => ({ ...account }))
      .sort((a, b) => b.createdAt - a.createdAt),
  );
}

export async function resetAccountKey(slug: string): Promise<MemberAccount | null> {
  const normalized = normalizeAccountName(slug);
  if (!normalized) return null;

  if (redis) {
    const account = parseStoredAccount(await redis.get(accountNameKey(normalized)));
    if (!account) return null;
    account.key = makeAccountKey();
    await redis.set(accountNameKey(normalized), JSON.stringify(account));
    return account;
  }

  return withState((state) => {
    const account = state.accounts[normalized];
    if (!account) return null;
    account.key = makeAccountKey();
    return { ...account };
  });
}

export async function setAccountPlus(
  slug: string,
  granted: boolean,
): Promise<MemberAccount | null> {
  const normalized = normalizeAccountName(slug);
  if (!normalized) return null;

  if (redis) {
    const account = parseStoredAccount(await redis.get(accountNameKey(normalized)));
    if (!account) return null;
    if (granted) {
      account.plusKey = account.plusKey || makePlusKey();
      account.plusSince = account.plusSince || Date.now();
    } else {
      delete account.plusKey;
      delete account.plusSince;
    }
    await redis.set(accountNameKey(normalized), JSON.stringify(account));
    return account;
  }

  return withState((state) => {
    const account = state.accounts[normalized];
    if (!account) return null;
    if (granted) {
      account.plusKey = account.plusKey || makePlusKey();
      account.plusSince = account.plusSince || Date.now();
    } else {
      delete account.plusKey;
      delete account.plusSince;
    }
    return { ...account };
  });
}

export async function deleteAccount(slug: string): Promise<boolean> {
  const normalized = normalizeAccountName(slug);
  if (!normalized) return false;

  if (redis) {
    const removed = await redis.del(accountNameKey(normalized));
    await redis.srem(ACCOUNT_INDEX_KEY, normalized);
    return Number(removed) > 0;
  }

  return withState((state) => {
    if (!state.accounts[normalized]) return false;
    delete state.accounts[normalized];
    return true;
  });
}

export async function deleteTicket(ticketId: string): Promise<boolean> {
  if (redis) {
    const ticket = await redis.get<Ticket>(ticketKey(ticketId));
    if (!ticket) return false;
    await Promise.all([
      redis.del(ticketKey(ticketId)),
      redis.del(ticketTokenKey(ticket.token)),
      redis.srem(TICKET_INDEX_KEY, ticketId),
    ]);
    return true;
  }

  return withState((state) => {
    if (!state.tickets[ticketId]) return false;
    delete state.tickets[ticketId];
    return true;
  });
}

export function statusLabel(status: PurchaseStatus): string {
  switch (status) {
    case "pending":
      return "Verifying";
    case "queued":
      return "In queue";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "expired":
      return "Expired";
  }
}
