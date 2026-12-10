export type PurchaseStatus = "pending" | "queued" | "approved" | "rejected" | "expired";

export interface Purchase {
  id: string;
  coin: string;
  txid: string;
  contact?: string;
  status: PurchaseStatus;
  createdAt: number;
  expiresAt: number;
  /** Secret returned only to the buyer that created the purchase. */
  accessToken?: string;
  plusKey?: string;
  reviewedAt?: number;
  note?: string;
  ticketId?: string;
  ticketToken?: string;
}

export interface PublicPurchase {
  id: string;
  coin: string;
  txid: string;
  status: PurchaseStatus;
  createdAt: number;
  expiresAt: number;
  plusKey?: string;
  note?: string;
  ticketId?: string;
  ticketToken?: string;
  position?: number;
}

export interface PurchaseOverview {
  active: boolean;
  activePurchase?: PublicPurchase;
  queueLength: number;
  mode: "redis" | "file" | "memory";
}

export type TicketStatus = "open" | "closed";
export type TicketAuthor = "admin" | "buyer" | "system";

export interface TicketMessage {
  id: string;
  author: TicketAuthor;
  body: string;
  createdAt: number;
}

export interface TicketFileMeta {
  id: string;
  name: string;
  size: number;
  createdAt: number;
}

export interface TicketFile extends TicketFileMeta {
  storedName?: string;
  url?: string;
}

export interface Ticket {
  id: string;
  /** Present for Yart+ order tickets, absent for free support tickets. */
  purchaseId?: string;
  /** Claimed account name for free support tickets. */
  memberName?: string;
  /** Optional contact left by a support ticket opener. */
  contact?: string;
  token: string;
  status: TicketStatus;
  subject: string;
  createdAt: number;
  updatedAt: number;
  messages: TicketMessage[];
  files: TicketFile[];
}

export interface PublicTicket {
  id: string;
  purchaseId?: string;
  memberName?: string;
  status: TicketStatus;
  subject: string;
  createdAt: number;
  updatedAt: number;
  messages: TicketMessage[];
  files: TicketFileMeta[];
  coin?: string;
  plusKey?: string;
  contact?: string;
  token?: string;
}

export interface MemberAccount {
  /** Display name exactly as claimed. */
  name: string;
  /** Lowercase canonical name; unique across the site. */
  slug: string;
  /** Random numeric access key, formatted XXXX-XXXX-XXXX-XXXX. */
  key: string;
  /** Minecraft username linked to the account. */
  minecraft?: string;
  /** Yart+ key granted by staff from the accounts desk. */
  plusKey?: string;
  plusSince?: number;
  createdAt: number;
}

export interface ChangelogEntry {
  id: string;
  version: string;
  title: string;
  body: string;
  date: string;
  createdAt: number;
}

export interface SiteSettings {
  announcement: string;
  announcementEnabled: boolean;
  checkoutOpen: boolean;
  updatedAt: number;
}
