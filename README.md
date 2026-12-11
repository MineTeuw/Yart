# Yart Client — winter site

A Christmas-themed marketing site, license dashboard, crypto checkout and staff desk for **Yart
Client**. Built with Next.js 16 (App Router), React 19, TypeScript and a custom CSS design system.
Deploys to Vercel as-is.

- Landing page with the real ClickGUI screenshot, showcase video, GUI gallery, advent grid and FAQ
- **Name-based dashboard**: claim a unique name once, get a numeric access key and skip the key form
- **Yart+** checkout: $10 USD in Bitcoin, Ethereum, Litecoin or Solana, one buyer verified at a time
- **Instant build delivery**: the client jar is served by GitHub for free members and approved
  Yart+ buyers, with no staff upload and no Vercel bandwidth bill
- **Accounts**: claim a name and link your Minecraft username; staff can hand out Yart+ straight
  from the accounts desk, reset keys or release a name
- **Live support chat**: anyone can start a chat at `/support` — free members, Yart+ buyers or
  guests who leave a contact — without needing a purchase. Messages arrive on their own, with
  chat bubbles, Enter-to-send and a jump-to-latest pill
- Staff desk: approve payments, chat back from the inbox, reset member keys, release names, delete
  chats, attach a `.jar`
- Editable site announcement, checkout pause switch and public changelog
- Server-side security: signed expiring sessions, password cooldown, rate limits, origin checks,
  access tokens for purchases and tickets, CSP and hardened headers

---

## Quick start

```bash
cd yart-site
npm install
cp .env.example .env.local   # then edit the values
npm run dev
```

Open <http://localhost:3000>.

The repo is production-ready: every crypto network uses the live address built into `lib/config.ts`,
demo mode is off, and the admin password is read from the server environment. Copy `.env.example` to
`.env.local` to override the admin password or any address locally. The local admin password is set
in `.env.local` — change it before deploying.

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build (also type-checks) |
| `npm run start` | Serve the production build |

---

## Environment variables

Copy `.env.example` to `.env.local` and fill in the values. On Vercel, add the same variables in
**Project → Settings → Environment Variables**.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Canonical URL used for metadata, sitemap, robots and origin checks |
| `SITE_ORIGIN` | No | Extra allowed origin(s) for previews, comma-separated |
| `NEXT_PUBLIC_BTC_ADDRESS` | No | Live Bitcoin address is built in; set this only to override it |
| `NEXT_PUBLIC_ETH_ADDRESS` | No | Live Ethereum address is built in; set this only to override it |
| `NEXT_PUBLIC_LTC_ADDRESS` | No | Live Litecoin address is built in; set this only to override it |
| `NEXT_PUBLIC_SOL_ADDRESS` | No | Live Solana address is built in; set this only to override it |
| `NEXT_PUBLIC_CHECKOUT_DEMO` | No | `1` shows the preview-mode warning. Set `0` for production |
| `ADMIN_PASSWORD` | **Yes** | Password for `/admin`. Server-side only |
| `ADMIN_SECRET` | **Yes** | Long random value used to sign admin sessions. Changing it logs everyone out |
| `ADMIN_SESSION_HOURS` | No | Session lifetime, 1–72 (default `8`) |
| `KV_REST_API_URL` | Recommended on Vercel | Upstash Redis REST URL (Vercel KV sets this automatically) |
| `KV_REST_API_TOKEN` | Recommended on Vercel | Upstash Redis REST token |
| `UPSTASH_REDIS_REST_URL` | Alternative | Used if the `KV_*` names are absent |
| `UPSTASH_REDIS_REST_TOKEN` | Alternative | Used if the `KV_*` names are absent |
| `BLOB_READ_WRITE_TOKEN` | For ticket uploads on Vercel | Vercel Blob store token for `.jar` attachments |
| `DISCORD_WEBHOOK_URL` | Optional | Staff log webhook for new accounts, downloads and auto-approved orders. Server-side only |
| `DOWNLOAD_URL` | No | Override the GitHub jar URL used by `/api/download` |

All four networks are enabled by default using the addresses in `lib/config.ts`. Set an env var only
to override that address. The API rejects purchases when the checkout is paused from the staff desk.

---

## Crypto checkout

1. Buyer picks a network. The page shows the address, a QR code and the $10 USD price.
2. Buyer sends the USD equivalent and pastes the transaction ID.
3. The transaction ID is validated by format:
   - BTC / LTC: 64 hex characters
   - ETH: `0x` + 64 hex characters (the prefix is optional)
   - SOL: 64–100 base58 characters
4. The server checks the transaction on-chain — Blockstream (BTC), LitecoinSpace (LTC), a public
   Ethereum JSON-RPC (ETH) and the Solana RPC (SOL) — and compares the amount sent to the Yart
   address against the live CoinGecko price for $10.
5. A valid payment unlocks Yart+ immediately: key, order chat and build. Unconfirmed transactions
   wait in a FIFO queue and are checked again on every status poll, then approve themselves.
6. Transactions that exist but pay the wrong address, the wrong amount or failed on-chain are
   rejected immediately. The reason is shown to the buyer and listed in `/admin → Payments`, so a
   mistyped transaction ID never blocks the real one — the checkout also offers a
   **Use a different txid** button while a payment is still confirming.
7. The buyer's checkout polls `/api/purchase/status` every 5 seconds. The key appears there and is
   saved per account in `localStorage` for the dashboard.
8. Staff can still approve or reject by hand in `/admin → Payments` if a network API is down.

The `.jar` is downloaded from GitHub. `/api/download` is a tiny same-origin redirect that logs the
download and sends the browser to the raw file, so Vercel never pays for the 3 MB transfer. The free
download on the dashboard and the Yart+ download in the order chat use the same file, but the Plus
download is labelled `YartPlus-Build-v<version>.jar`.

Each purchase gets a secret access token. Knowing the purchase UUID alone is not enough to read its
status.

### Upstash Redis / Vercel KV setup

1. In the Vercel dashboard open **Storage → Marketplace** and add **Upstash Redis**.
2. Connect it to the project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN`.
3. Redeploy. The staff footer should show `storage: redis`.

Without Redis the site falls back to `.data/purchases.json` locally and in-memory storage on Vercel.
In-memory storage does not survive serverless invocations, so Redis is required in production.

---

## Order and support chats

Approving a payment opens a private chat with a random 32-character token.

- Chat page: `/ticket/<token>` — live bubbles, order details and an instant build download
- **Public support page**: `/support` — name, optional contact and a first message; no purchase
  required, so guests can start a chat too
- Free members: **Dashboard → Something not working?** — starts a support chat without a purchase
- Messages poll every 3 seconds on the member side and every 4 seconds in the staff desk; sending
  is optimistic, Enter sends and Shift+Enter adds a new line
- Staff: `/admin → Tickets` — inbox, reply, close/reopen, delete, upload `.jar` (max 25 MB)
- Staff: `/admin → Accounts` — search claimed names, MC names or keys, copy keys, give or revoke
  Yart+, reset a key or release a name
- Uploads go to Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set, otherwise to `.data/uploads` locally
- Downloads are proxied through the API and require either the chat token or an admin session

Support chats are tied to the claimed name and key when one is supplied, so the name cannot be
spoofed; guests can instead leave an email or another contact. The sender still holds the chat
token for replies. Chat pages are `noindex`, excluded from `robots.txt` and served with `no-store`.

---

## Staff desk

- URL: `/admin`
- Password: `ADMIN_PASSWORD` from the environment (never shipped to the browser)
- Session: signed HMAC cookie with an expiry, `httpOnly`, `sameSite=strict`, `secure` in production
- **Payments**: active slot, FIFO queue, approve/reject, explorer links, key and ticket creation
- **Tickets**: reply in a live chat, attach builds, close/reopen, delete an abusive or duplicate chat
- **Accounts**: every claimed name with its Minecraft username, search by name/MC/key, copy, give
  or revoke Yart+, reset key, release name
- **Site content**: announcement banner, checkout open/paused switch, changelog publishing
- Auto-refreshes every 10 seconds; `noindex` and disallowed in `robots.txt`

### Password cooldown

- 5 wrong passwords from one IP → **10-minute cooldown**
- Additional per-minute and per-hour limits slow repeated guessing
- A correct password clears the failure counter
- Error responses stay generic and never reveal whether a password or secret is configured

The cooldown is stored in Redis when configured, with an in-memory fallback for local development.
For a production site with multiple serverless instances, connect Redis so the lockout is shared.

---

## Dashboard accounts

`/dashboard` does **not** ask for a license key. On the first visit the visitor claims a name:

- names are 3-20 characters (`A-Z`, `a-z`, `0-9`, `_`) and unique across the site, case-insensitive
- a Minecraft username (3-16 characters) is linked to the account and shown in the staff accounts
  desk, so staff can match a site name to an in-game name
- the server generates a random numeric access key (`0000-0000-0000-0000`) for that name
- the name and key are saved in the browser, so returning visitors stay signed in
- the key acts as the password, and can be used from **I already have a key** on another device

Name claims and sign-ins are rate-limited, and keys are compared in constant time. Accounts live in
the same Redis store as purchases and tickets (or `.data/purchases.json` locally), so a name cannot
be claimed twice. The dashboard offers:

- direct download of the client jar through `/api/download` (GitHub-hosted)
- SHA-256 copy button (`43A3DF75…37B0E5`)
- Yart+ status and an **Open your order chat** link after a purchase is approved
- live changelog from the staff desk, install steps and support links

Yart+ keys are separate from the account key. After approval the checkout saves the Yart+ key in a
per-account browser slot, and the server looks it up to unlock Yart+ status and the order chat link.
Staff can also grant Yart+ from `/admin → Accounts`; that key is attached to the account and appears
on the member's dashboard the next time it loads. Revoking clears the grant server-side, and the
dashboard re-checks the cached key on load so the badge and key disappear instead of going stale.

The JAR is downloaded from GitHub (`site.downloadUrl`). Update `site.version`, `site.fileSize` and
`site.sha256` in `lib/config.ts` when you ship a new build.

---

## Security

- Admin password and `ADMIN_SECRET` are read only on the server. No admin secret is bundled into
  client JavaScript.
- Sessions are HMAC-signed and expire. Tampered or expired cookies are rejected.
- Password comparison is constant-time; wrong passwords trigger the cooldown above.
- All state-changing API routes reject cross-site origins and require JSON bodies.
- Purchase status requires the purchase UUID **and** its secret access token.
- Ticket access requires the random ticket token. Admin routes require a valid session.
- Every API route is rate-limited by IP (Redis-backed when configured).
- Uploads are limited to `.jar` zip archives, 25 MB, and are served with `nosniff` and an attachment
  disposition.
- Security headers include CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy,
  Permissions Policy and cross-origin isolation.
- `/admin`, `/ticket/*` and all APIs are `noindex`; admin and ticket responses are `no-store`.
- ACCOUNTS: name claims are a convenience identity layer, not proof of purchase. Keys are bearer
  secrets stored in the browser — do not reuse them as anything else.

Rotate `ADMIN_PASSWORD` and `ADMIN_SECRET` before going live, and never commit `.env.local`.

---

## Deploying to Vercel

1. Push the `yart-site` folder to a Git repository (the folder itself is the project root).
2. Import the repo in Vercel. The framework preset is detected as Next.js.
3. Add the environment variables from the table above.
4. Connect Upstash Redis for persistent purchases, tickets, content and rate limits.
5. Connect a Vercel Blob store if staff should upload jars on the deployed site.
6. Deploy, then set `NEXT_PUBLIC_SITE_URL` to the production domain and redeploy so metadata,
   `robots.txt`, `sitemap.xml` and origin checks use the right host.

`next.config.mjs` pins the Turbopack root to the project directory and defines the security headers.

---

## Project layout

```
yart-site/
├─ app/
│  ├─ (site)/               # marketing routes with nav + footer
│  │  ├─ page.tsx           # landing page
│  │  └─ store/page.tsx     # Yart+ checkout page
│  ├─ dashboard/page.tsx    # name claim / sign-in + dashboard
│  ├─ admin/page.tsx        # staff desk
│  ├─ ticket/[token]/       # buyer order ticket
│  ├─ api/
│  │  ├─ purchase/          # create purchase + status polling
│  │  ├─ tickets/[token]/   # buyer messages + file downloads
│  │  ├─ account/           # name claim, sign-in and Yart+ key lookup
│  │  ├─ content/           # public changelog + announcement
│  │  └─ admin/             # login, purchases, tickets, content, uploads
│  ├─ globals.css           # full design system
│  ├─ layout.tsx            # fonts, metadata, snow, scroll reveal
│  ├─ robots.ts / sitemap.ts / manifest.ts
│  └─ not-found.tsx
├─ components/              # nav, footer, gallery, checkout, dashboard, admin, tickets…
├─ lib/                     # config, account, license, txid, store, auth, security, files, format, types
├─ public/
│  ├─ assets/               # logo, screenshots, showcase video + poster, icon
│  └─ downloads/            # yart-client-1.0.0.jar
└─ .data/                   # local storage + uploads (git-ignored)
```

---

## Design notes

- Midnight purple + ice blue palette, aurora background, canvas snowfall
- Real ClickGUI screenshot in the hero, cut out with transparent rounded corners
- Glass cards, Sora / Manrope / JetBrains Mono via `next/font`
- Light-string hero, snow hills, hover-to-open advent doors, interactive GUI gallery
- Scroll-reveal animations with a `prefers-reduced-motion` fallback
- Fully responsive down to small phones; the mobile menu is a full-screen overlay
