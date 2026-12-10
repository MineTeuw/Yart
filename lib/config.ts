export type CoinId = "btc" | "eth" | "ltc" | "sol";

export interface Coin {
  id: CoinId;
  name: string;
  symbol: string;
  glyph: string;
  network: string;
  address: string;
  accent: string;
  explorer: (txid: string) => string;
}

export const site = {
  name: "Yart Client",
  shortName: "Yart",
  tagline: "Own the night. Rule the winter.",
  description:
    "A next-generation Minecraft client wrapped in a winter wonderland. 70+ modules, Fabric 1.21.11, and a community that never sleeps.",
  /** Same-origin hop that logs the download and redirects to GitHub. */
  downloadPath: "/api/download",
  /** Bytes are served by GitHub, so Vercel does not pay for downloads. */
  downloadUrl:
    process.env.DOWNLOAD_URL ||
    "https://raw.githubusercontent.com/dakotafrr-afk/meow/main/yart-client-1.0.0.jar",
  version: "1.0.0",
  minecraft: "1.21.11",
  loader: "Fabric",
  fileSize: "3.0 MB",
  sha256: "43A3DF753733BF171A0482AA8F75DFD15106E5D5796DE125172DAB2E6137B0E5",
  priceUsd: 10,
  year: 2026,
};

export const coins: Coin[] = [
  {
    id: "btc",
    name: "Bitcoin",
    symbol: "BTC",
    glyph: "₿",
    network: "Bitcoin",
    address:
      process.env.NEXT_PUBLIC_BTC_ADDRESS || "bc1qz4svnjym2pa829y39kxrupd8t8nggkw9jz5dlt",
    accent: "#f7931a",
    explorer: (txid) => `https://mempool.space/tx/${txid}`,
  },
  {
    id: "eth",
    name: "Ethereum",
    symbol: "ETH",
    glyph: "Ξ",
    network: "ERC-20 / Mainnet",
    address:
      process.env.NEXT_PUBLIC_ETH_ADDRESS || "0xBAB4c7373130A6DA1e2dd88A34dafA043Ff59d10",
    accent: "#8c9eff",
    explorer: (txid) => `https://etherscan.io/tx/${txid}`,
  },
  {
    id: "ltc",
    name: "Litecoin",
    symbol: "LTC",
    glyph: "Ł",
    network: "Litecoin",
    address:
      process.env.NEXT_PUBLIC_LTC_ADDRESS || "LcevkLA4Egnfj5keLvaph4PdMghk6tVe2B",
    accent: "#b8b8c8",
    explorer: (txid) => `https://blockchair.com/litecoin/transaction/${txid}`,
  },
  {
    id: "sol",
    name: "Solana",
    symbol: "SOL",
    glyph: "◎",
    network: "Solana",
    address:
      process.env.NEXT_PUBLIC_SOL_ADDRESS || "C1iqhkL3n3moMFfXEXVmggECtorsyE9xtRmgdreyDaXz",
    accent: "#14f195",
    explorer: (txid) => `https://solscan.io/tx/${txid}`,
  },
];

export const checkoutDemo = process.env.NEXT_PUBLIC_CHECKOUT_DEMO === "1";

/** How staff attachments are presented to a Yart+ buyer. */
export const plusBuildName = `YartPlus-Build-v${site.version}.jar`;

export function coinById(id: string): Coin | undefined {
  return coins.find((coin) => coin.id === id);
}

export function configuredCoins(): Coin[] {
  return coins.filter((coin) => coin.address.trim().length > 0);
}

export const modules = [
  { name: "Combat", count: 15, icon: "swords", blurb: "Totems, crystals, anchors, aura and the cleanest swaps in the game." },
  { name: "Base Finding", count: 3, icon: "map-pin", blurb: "Block entity debug, light ESP and suspicious chunk detection." },
  { name: "Render", count: 13, icon: "eye", blurb: "Storage, players, mobs, holes, loot and trajectories through anything." },
  { name: "Visuals", count: 26, icon: "sparkles", blurb: "Knife, 3D characters, atmosphere, emotes and full color grading." },
  { name: "World", count: 2, icon: "globe", blurb: "Gamma that goes past vanilla and weather on your terms." },
  { name: "Misc", count: 7, icon: "ellipsis", blurb: "Fast place, auto tool, freecam, name protection and more." },
  { name: "Client", count: 4, icon: "settings", blurb: "Friends, rich presence, ClickGUI and a fully editable HUD." },
  { name: "Friends", count: 0, icon: "users", blurb: "Middle-click to add. Never hit a friend again, on any module." },
  { name: "Configs", count: 0, icon: "folder", blurb: "Share your entire setup with a five-digit code in one click." },
];

export const gallery = [
  { id: "combat", label: "Combat", count: 15, image: "/assets/gui/combat.png", blurb: "Totems, crystals, anchors and aura." },
  { id: "base-finding", label: "Base Finding", count: 3, image: "/assets/gui/base-finding.png", blurb: "Find what the map hides." },
  { id: "render", label: "Render", count: 13, image: "/assets/gui/render.png", blurb: "See through the storm." },
  { id: "visuals", label: "Visuals", count: 26, image: "/assets/gui/visuals.png", blurb: "Make the world yours." },
  { id: "world", label: "World", count: 2, image: "/assets/gui/world.png", blurb: "Bright nights, clear skies." },
  { id: "misc", label: "Misc", count: 7, image: "/assets/gui/misc.png", blurb: "The little quality-of-life wins." },
  { id: "client", label: "Client", count: 4, image: "/assets/gui/client.png", blurb: "HUD, friends and presence." },
  { id: "friends", label: "Friends", count: 0, image: "/assets/gui/friends.png", blurb: "Keep your people safe." },
  { id: "configs", label: "Configs", count: 0, image: "/assets/gui/configs.png", blurb: "Share a setup in one code." },
];

export const faqs = [
  {
    q: "How do I install Yart Client?",
    a: "Install Fabric Loader for Minecraft 1.21.11, drop yart-client-1.0.0.jar into your mods folder, and launch the Fabric profile. Java 21 is recommended.",
  },
  {
    q: "Is Yart+ a subscription?",
    a: "No. Yart+ is a one-time $10 USD upgrade. You keep it. No renewals, no surprise charges.",
  },
  {
    q: "How does the crypto checkout work?",
    a: "Pick a network, send $10 USD worth of crypto to the address shown, then paste the transaction ID. The site checks the blockchain itself and unlocks Yart+ as soon as the payment is found — usually within seconds. Nothing is manually reviewed.",
  },
  {
    q: "Why is there a purchase queue?",
    a: "If a transaction is still confirming on-chain, it waits in line until the network catches up. You keep your place automatically and the site approves you the moment the payment is visible.",
  },
  {
    q: "Is Yart affiliated with Mojang or Microsoft?",
    a: "No. Yart Client is an independent project and is not affiliated with Mojang Studios or Microsoft.",
  },
];
