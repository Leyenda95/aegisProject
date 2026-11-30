<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="frontend/public/images/aegis_mark_light.svg">
    <img width="112" alt="Aegis logo" src="frontend/public/images/aegis_mark.svg">
  </picture>
</p>

<h1 align="center">AEGIS</h1>

<p align="center"><b>Private commerce intelligence on Midnight</b></p>

Market intelligence and rewards powered by anonymous ZK proofs of purchase. Stores see what customers want and reward whoever buys it. Customers stay invisible.

## What is Aegis?

Aegis is a privacy-preserving commerce system built on Midnight Network, made for the small neighbourhood shop. It solves a fundamental tension in commerce: stores need to know what customers want and to reach the right ones, but customers don't want to be tracked. Big chains get both with loyalty cards, tracking and data brokers. Aegis gives any shop the same two things with zero-knowledge proofs instead:

- **Public market intelligence.** Every purchase a customer chooses to publish becomes an anonymous signal that adds to public counters on Midnight: what sells, what is rising, when people buy and how much they spend. Anyone can read them, and an AI agent turns them into a report for each shop.
- **Rewards with proof of purchase.** A verified purchase works as a credential. Shops publish offers with conditions, and a customer applies by proving they hold a verified purchase that meets them, without revealing which purchase or who they are. In return they get a one-time coupon that only the offering shop can redeem, and they can leave a verified anonymous review, one per real purchase. Every offer sits in a public catalog, so a corner shop can reach the customers of any other shop without tracking anyone or buying a list.

**How it works:**

1. An administrator registers the store: its public key goes into the store tree.
2. The store charges and seals the receipt on-chain: it adds a commitment to the tree of sealed receipts and proves it belongs to a registered store, without saying which one.
3. The customer gets the receipt as a QR and keeps it on their phone.
4. Whenever they want, the customer publishes a signal: a ZK proof that the receipt is sealed and unused, revealing only what they chose to share. Never who they are, and never which sealing it comes from. The same signal stores a private credit that ties the purchase to a key only the customer's phone holds.
5. The contract records the receipt's nullifier, so it can't be published twice, and adds the signal to the public counters.
6. An AI agent reads the counters, writes each store's market report and can suggest an offer.
7. A store publishes an offer: the condition a purchase must meet (what was bought, colour, size range, minimum amount, how recent, at this store or at another one) and the discount. Offers are public, and the store signs them as itself.
8. The customer's phone checks each offer against its receipts in private, with the same `meets` function the proof runs. To apply, it proves it owns a credit whose purchase meets the condition. The contract issues a coupon, and each customer can apply only once per offer.
9. The customer shows the coupon at the store, which redeems it on-chain. Only the store that made the offer can redeem it, and only once.
10. With a verified purchase at a store, the customer can rate it from 1 to 5 stars: one review per purchase, and nobody learns who wrote it.

**Selective disclosure.** Category and subcategory are always sent; the customer decides the rest, purchase by purchase, with switches on their phone:

| What | How it gets there | What the chain sees |
|---|---|---|
| Ticket amount | Proven from the sealed receipt | A band: under 20, 20 to 50, 50 to 100, 100 to 300, 300 EUR or more |
| Purchase date | Proven from the sealed receipt | The units on the day of the purchase, even if the signal goes out later, and the day of the week |
| Age | Declared by the customer, kept only on their phone | A band: 18 to 24, 25 to 34, ..., 65 or more. Never the exact age |
| Average ticket | Worked out by the customer's phone from the receipts it keeps; the customer only chooses whether to share it, and sees it in the Privacy tab | A band, same cuts as the amount |

Each signal adds at most one to each of these public band counters (the purchase date adds its units to that day) and nothing to the ones the customer leaves off. There is no profile on-chain: no account, no pseudonym, nothing that ties two signals to the same person. The store, colours, sizes, line amounts, the time of day and the nonce never leave the proof, yet they stay in the receipt on the phone, where they let the customer prove they meet an offer. So a neighbourhood shop can see how much people spend per purchase, which days they buy and which age groups are buying, the same picture a big chain pays for, while the customer stays invisible. The AI agent always tells proven figures apart from the ones nobody checks on-chain.

**The market.** Everything in the **Market** tab is public on Midnight:

- **Activity**: verified units, published signals, registered stores, active offers, applications and redeemed coupons; units by purchase day compared with the previous period, with a forecast; the latest signals live; what is rising most and falling most; and the AI agent's report, whose suggested offer opens ready to publish in **My store**.
- **Sectors**: a market map of every sector and subcategory.
- **Who buys**: spend per purchase, weekdays, a purchase calendar, declared age, the average ticket and how often buyers share each piece of data.
- **Lab**: cross any two dimensions, as a chart or a table, and compare them over time. Cells with fewer than 5 signals are hidden, along with the cells that would let someone work them out by subtraction.
- **Offers**: from purchase to coupon, demand that no offer rewards yet, and the offers with most applications.
- **Offers catalog**: every offer from every store, with **My coupons** (kept on the device), **Stores** (rating and verified reviews) and **My store** (publish an offer, redeem a coupon).

## Try it

Everything runs against Midnight's **Preprod** testnet. There are two ways to try it.

### Option A: hosted version

Open **[aegis-midnight.vercel.app](https://aegis-midnight.vercel.app/)**. It's connected to a shared contract on Preprod with 17 registered demo shops, more than 50 offers and months of market history. While sponsorship is on, Aegis pays the network fees, so you don't need a wallet at all. If you connect a Midnight wallet extension (Lace or 1AM, Preprod network), your wallet signs and pays instead; if sponsorship is off, you need one with DUST.

1. On the landing page, choose **Explore**. A short intro leads into an 11-step guided tour over the real demo; you can switch to **Explore freely** at any time, and a recap closes it.
2. Optionally, choose **Connect Wallet**.
3. At the till, add a couple of products to the basket and choose **Charge & generate QR**. This seals a receipt on-chain and shows it as a QR.
4. Publish the signal, in either of these ways:
   - Scan the QR with your phone's camera: it opens the Aegis phone app (`/app`) with the ticket ready, and you can add it to your home screen.
   - Or use the phone next to the till on the same computer (the **User** tab on smaller screens): the receipt you just sealed shows up as a new ticket. Tap **Publish signal**.
5. Review what will be shared, choose where the proof is generated (see below) and publish. The publish sheet follows the real steps until the signal lands in the public aggregate, and the **Market** tab lists it among the latest signals.
6. Step into a shop's shoes: generate the agent's report and publish the offer it suggests, or write your own with **Publish offer**.
7. Back on the phone, the **Offers** tab marks the offers one of your purchases meets. Apply to get a coupon, redeem it in **My store**, and leave a verified review of the shop where you bought.

### Option B: run it locally

When you run it yourself, you deploy your own contract instance from the browser and become its admin, so the full loop (register stores, seal a receipt, publish a signal, publish an offer, apply, redeem, review) works standalone, with no coordination needed.

**Prerequisites**

- Node.js >= 22
- A Midnight proof server reachable at `http://127.0.0.1:6300`
- A Midnight wallet extension (Lace or 1AM) with some Preprod NIGHT/DUST, to deploy and set up the contract
- A Blockfrost project id for Midnight Preprod (`BLOCKFROST_PROJECT_ID`)
- An API key for the AI agent, `ANTHROPIC_API_KEY` (optional), only needed for the market reports and suggested offers. Everything else works without it
- The Compact CLI (`compact`), only if you change the contract: the compiled contract and its ZK keys are committed in `contract/managed/aegis`

**Steps**

```bash
git clone https://github.com/Leyenda95/aegisProject.git
cd aegisProject
npm install                # installs contract, backend and frontend workspaces
cd backend
npm run start:preprod      # starts the API against Preprod (run it in its own terminal)
cd ../frontend
npm run dev                # starts the frontend, open the printed URL
```

Set the backend's variables in `backend/.env` before starting it (see `backend/.env.example` and the table below), including a long random `SETUP_TOKEN` (for example `openssl rand -hex 32`): the setup routes refuse to work without it. No contract is deployed yet at this point: that happens from the browser.

1. In the browser, open `/setup#token=<SETUP_TOKEN>`. The token stays in memory and leaves the address bar. In local development you can instead put the same value in `frontend/.env.local` as `VITE_SETUP_TOKEN` and just open `/setup` (once your wallet is connected, the header links to it as **Set up demo** while something is missing).
2. Follow the four steps, each one a transaction your wallet signs: **Connect Wallet** (Lace or 1AM, Preprod network) → **Deploy contract** (a fresh instance; the backend remembers it for next time) → **Register demo store** (registers the 17 demo shops) → **Load demo data** (starting counters and the sample offers, so the market and the agent have something to work with).
3. Try the flow: check out a basket at the till, tap **Publish signal** on the new ticket in the phone (the **User** tab on smaller screens), review what will be shared and publish. Then publish an offer, apply to it from the phone and redeem the coupon.

**Backend environment variables** (in `backend/.env` or the process environment)

| Variable | Needed for |
|---|---|
| `MIDNIGHT_NETWORK` | `local`, `preprod` or `preview`. `npm run start:preprod` sets it for Preprod |
| `BLOCKFROST_PROJECT_ID` | Preprod indexer and RPC (required on Preprod, and the token stays in the backend) |
| `SETUP_TOKEN` | Unlocks the setup routes (deploy, contract address, store registration, demo data). Without it they are disabled |
| `ANTHROPIC_API_KEY` | AI agent for the market reports (optional) |
| `PROOF_SERVER_URL` | Use another proof server than the network default (as on Railway) |
| `SPONSOR_URL`, `SPONSOR_TOKEN` | Sponsored transactions through the aegis-signal-bot (optional, and both must be set) |
| `LEGACY_HISTORY` | Preprod only: `off` stops reading the previous contract's history (see below) |
| `RATE_LIMIT_*` | Optional per-IP hourly limits on offers, agent reports, sponsored transactions, submitted transactions and lab queries. Empty or 0 means no limit |

### Prove on your own device (optional)

By default the backend generates the customer's proofs, which means the receipt travels to it, and when applying to an offer or writing a review, the customer's secret too. When publishing, you can choose **Local** instead of **Aegis Proof Server**: the browser then builds the transaction itself (the signal, the application to an offer or the review) and proves it with a proof server running on your machine, so neither the receipt nor the secret leaves your device. Start one with:

```bash
docker run -p 6300:6300 midnightntwrk/proof-server:9.0.2
```

The page picks it up on its own as soon as it answers on `127.0.0.1:6300`. If the browser asks whether the page may access your local network, allow it: that is how it reaches the proof server.

The backend then only serves the public contract state (`GET /contract-states`) and, if sponsorship is on, forwards the already proven transaction (`POST /sponsor-signal`, which only accepts a single customer call to this contract: `submitPurchase`, `applyOffer` or `postReview`). If another transaction changed the contract first, it answers so and the browser proves it again.

## Architecture

Aegis has three parts: a Compact contract that holds the rules, the public counters and the offers, a backend that builds and proves transactions and follows the chain, and a React frontend. Everything runs on Midnight Preprod.

| Folder | What it holds |
|---|---|
| `contract/` | `aegis.compact`, its TypeScript witnesses, the shared receipt, offer and signal definitions, the committed compiler output (`managed/aegis`) and the simulator tests |
| `backend/` | Node API (`api.ts`), request validation (`requests.ts`), transaction builder and prover client (`contract.ts`), live history and SSE (`history.ts`), history of the previous contract (`legacy.ts`), lab crosses (`crosses.ts`), AI agent (`agent.ts`), sponsorship (`sponsor.ts`) |
| `frontend/` | React app: landing, guided demo, till and phone demo, market and lab, offers catalog, installable phone app (`/app`), deploy helper (`/setup`) |

### How the pieces connect

```
Browser (Vercel) ──► Backend + proof server (Railway) ──► Midnight Preprod (Blockfrost)
       │                          │
       ▼                          ▼
 Wallet (Lace, 1AM)     AI agent (aggregate counters only)
```

The browser never talks to Blockfrost: its token stays in the backend, and the frontend reads the public state through `GET /state`. The local proof server is optional. Without it, the backend's proof server proves the customer's calls. Sponsorship is optional too: without `SPONSOR_URL` and `SPONSOR_TOKEN` the backend returns the proven transaction and the connected wallet pays. With it, the app asks for sponsorship only when no wallet is connected.

### Notes on the flow

- **Reading state.** `GET /state` is public ledger data. The backend reads it from the Preprod indexer (served by Blockfrost) and decodes it with the contract's `ledger()` function. No proof, no key, no privileged access. What the backend has read is kept on disk (`.history-<network>-experimental.json`, next to `.contract-address-<network>-experimental`), so a restart only fetches the transactions it hasn't seen.
- **Market.** The market counts every signal, like the on-chain counters, and compares each period with the previous one (`GET /history`); the lab's crosses come from `GET /crosses`, already suppressed. On Preprod, the market's history starts with the public signals of the previous Aegis contract, read once from the chain (`.history-legacy-preprod.json`). That contract only stored categories and subcategories, so the bands it never had are generated, and days are completed with generated signals up to a believable volume; this base replaces the demo data load. `LEGACY_HISTORY=off` turns it off, and then a period that includes the demo data load says so and isn't compared with the previous one.
- **Insights.** The AI agent returns trending categories and recommendations over 1W, 1M, 3M and 1Y windows. The counters are the same ones the market shows for that period, and the previous period is only passed along when the two can be compared. The model only ever sees aggregate numbers, never individual signals or user data, and it is told which figures the receipt proves, which ones customers declare (age) and which ones their phones compute (average ticket). It can propose one offer, which goes through the same validation as `POST /campaigns`.
- **Offers.** `GET /campaigns` lists them and `POST /campaigns` publishes one, proven with the store's key (visitors can publish as two of the demo shops; the rest only from `/setup`). `POST /build-tx/apply` applies with a purchase that meets the offer, `POST /redeem-coupon` redeems a coupon for the store that made the offer, `GET /coupon-status` says whether a coupon was issued and redeemed, and `POST /build-tx/review` posts a verified review. `GET /stores` returns each demo shop's reviews and stars. The phone downloads the public sets of used receipts, issued coupons and redeemed coupons whole (`GET /public-sets`) and checks its own on the device, so the backend never learns which signal or coupon a customer cares about.
- **Privacy limits.** A signal reveals a nullifier, not its receipt's commitment, so an observer can't match it to the store's sealing transaction; only timing and the shape of the basket remain as statistical hints, and sharing the purchase date narrows them. The store that made the sale can still recognise the signal of that sale, and with it the bands the customer shared in it. Age is declared and the average ticket is computed on the customer's phone; nobody checks either on-chain. Whoever generates a proof sees the receipt while doing it (and, for an application or a review, the customer's secret), unless it is proved on a local proof server. Offers and reviews are public by design: the store says who it is, the customer doesn't.

## Stack

| Layer | Technology |
|---|---|
| Smart contract | [Compact](https://docs.midnight.network/compact) (compiler `0.36.0`, language `>= 0.20`, runtime `0.21.0`), a Ledger 9 contract |
| Contract tests | Vitest, in-memory circuit simulator |
| Backend | Node.js + TypeScript (`tsx`), native `http` server, midnight-js `5.0.0`, compact-js `3.0.0`, `@midnightntwrk/ledger-v9`, `@midnightntwrk/wallet-sdk` `2.0.0` |
| Market intelligence | AI agent (Anthropic Messages API, aggregate counters only) |
| Frontend | React 19 + Vite 8 + TypeScript, React Router, TanStack Query, CSS Modules |
| Screenshot tests | Playwright (`npm run screens` in `frontend/`) |
| Wallet integration | Midnight DApp Connector API, Lace and 1AM |
| Network | Midnight Preprod (node + Blockfrost indexer), hosted or local proof server |
| Hosting | Frontend on Vercel, backend and proof server on Railway |
| Local devnet | Docker Compose (node + indexer + proof server) |

## Project status

Deployed on Preprod, contract `7d198197998da8de9a0d6d58b586f8e99026ccb0fe5492fc36c963cb70194f0b`.

- [x] Anonymous signals: category and subcategory are always sent; you decide the rest.
- [x] Selective disclosure in the contract: amount band and purchase date proven from the receipt, declared age and average ticket from the phone.
- [x] Anonymous stores, and each receipt can only be published once.
- [x] Rewards with proof of purchase: offers with conditions, applications that prove a verified purchase meets them, one-time coupons, verified anonymous reviews and a public offers catalog.
- [x] Sponsored fees.
- [x] Phone app: tickets stay on the device. Proving can be local too.
- [x] Live market, a lab with suppressed crosses and an AI agent report from aggregate data only, which can suggest an offer.

## What's next

- **Privacy against timing.** Today a signal goes out when the customer taps publish, so its timing can hint at the sale it comes from. A random publishing queue on the phone would blur that, and binding the receipt's date to the moment of sealing would stop anyone from backdating a purchase.
- **Point of sale integrations.** Plug into the systems stores already use, starting with a Shopify app. A store installs it, and from then on every checkout seals its receipt automatically and prints or emails the QR. That's how AEGIS stops being a demo and becomes something any shop, from a corner café to an online brand, can switch on in minutes.
- **A pilot with real neighbourhood shops.** A few shops in one neighbourhood sharing a dashboard of their joint market and publishing joint offers, on a leaner contract on the way to mainnet.
- **More proofs of purchase.** The same credential can back warranties, returns and loyalty rewards, all without a customer account.
- **Proven age.** Today the age band is declared. With a credential issuer, a customer could prove it without showing anything else, and stores could use it in their offers. Sharing always stays opt-in: the customer decides what to reveal and to whom.
