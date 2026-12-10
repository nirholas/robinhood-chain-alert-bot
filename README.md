# hood-alerts: Telegram, Discord and X alerts for Robinhood Chain

**robinhood-chain-alert-bot** (npm package `hood-alerts`) is a self-hosted alert bot for **Robinhood Chain** (chain ID 4663). One detection engine watches the chain for new token launches, bonding-curve graduations, whale trades, Stock Token price moves, DEX premium and discount against Chainlink, holder milestones and liquidity-pull rug warnings, and delivers them to Telegram, Discord and X. There is a free tier and an x402 USDG premium tier.

Requires Node.js `^22.20.0` or `>=24.5.0`.

## Which repository and which npm package

- This repository, `nirholas/robinhood-chain-alert-bot`, is the source of the npm package `hood-alerts` at version 0.2.0 (the `latest` tag). A build of this code matches the published 0.2.0 package, apart from later fixes that are not published yet.
- The package metadata on npm still names `nirholas/hood-alerts` as its repository and `https://nirholas.github.io/hood-alerts/` as its homepage. Neither exists. The real repository is this one and the real docs site is <https://nirholas.github.io/robinhood-chain-alert-bot/>.
- A sibling repository, [`robinhood-chain-alerts`](https://github.com/nirholas/robinhood-chain-alerts), documents `hood-alerts@0.1.1`, an earlier and different codebase (separate build, separate license). The two repositories are not mirrors. This README describes the code in this repository.
- Fixes made after the 0.2.0 publish (loading `.env` on start, corrected docs links, once-per-subscriber delivery) reach npm only with the next release. Running from a clone gets them now.

## Quickstart

```sh
git clone https://github.com/nirholas/robinhood-chain-alert-bot
cd robinhood-chain-alert-bot
npm ci
cp .env.example .env      # every variable is optional
npm run dev               # tsx watch, reads .env
```

To run the compiled build instead:

```sh
npm run build             # tsc -> dist/
npm start                 # node dist/src/index.js
```

To run the published 0.2.0 package without cloning: `npx -y hood-alerts`. That version reads real environment variables only, not a `.env` file.

With no tokens set, the detectors still connect to the public Robinhood Chain RPC and `GET /healthz` comes up on port 8080, with `eventCounts` and `lastEventAt` filling in as the chain produces events. Nothing is delivered until a chat subscribes, so set a Telegram or Discord token to go live. To watch detection without any bot or database, run `npm run probe`: it streams every alert the detectors would fire to the terminal for 90 seconds, read-only.

```sh
npm run probe                          # 90 s, chain-wide detectors
npm run probe -- --seconds 300 --token 0xTOKEN
```

## What it detects

| Detector | Topic | Source |
| --- | --- | --- |
| New token launch | `launches` (`launches:noxa`, `launches:odyssey`) | NOXA (instant Uniswap v3 pool) and The Odyssey (bonding curve) |
| Bonding-curve graduation | `graduations` | Odyssey curve fills and migrates to a locked Uniswap v3 pool |
| Whale trades | `whales`, or per-token `token:0x...` | Odyssey curve trades and Uniswap v3 swaps, chain-wide, threshold in USD |
| Stock Token price moves | `stock:SYMBOL` | Chainlink feed, rolling window, signed percent change |
| On-chain premium/discount (the arb signal) | `premiums` (premium tier) | DEX mid vs Chainlink feed, hysteresis ladder at 1/2/3/5/10/20/50% |
| Holder milestones | per-token `token:0x...` | Blockscout `token_holders_count`, crossing 10 through 100,000 |
| Liquidity-pull rug warning | `rugs` (premium tier), or per-token `token:0x...` | tracked pool's quote-side (USDG/WETH) reserves dropping sharply |

Every event is deduped per fingerprint before it reaches a subscriber, routed through a
premium, quiet-hours and digest gate, and rendered as a platform-native card (Telegram HTML, Discord
embed, a compact X post, or a structured console log line) with links back to the chain explorer
and `three.ws/markets/robinhood`.

Price-move and premium/discount alerts need the Stock Token's Chainlink feed, so they cover only
the tokens hoodchain's registry lists with a feed on chain 4663 (`listPricedStockTokens()`).
`watch <TICKER>` for a Stock Token without a feed is refused with its contract address, so you can
watch that address for whale, holder and liquidity alerts instead of subscribing to alerts that
could never fire.

## What it does not do

- It does not trade, swap or hold funds for you. The only transaction it can send is the premium purchase settlement, and only when the operator sets `HOOD402_SETTLER_KEY`.
- X is broadcast only. There is no inbound X bot, so you cannot message the account to subscribe.
- It is not a hosted service. You run the process, and it keeps its subscriptions in your own SQLite file.
- It ships no public library API. `main` and `bin` both point at the CLI process.
- A liquidity-pull alert is an early warning, not proof of a rug.

## Creating the bots

- **Telegram**: message [@BotFather](https://t.me/BotFather), `/newbot`, paste the token into
  `HOOD_ALERTS_TELEGRAM_TOKEN`. The bot registers its command list on startup.
- **Discord**: create an application at the
  [Developer Portal](https://discord.com/developers/applications), add a bot, copy the bot token
  into `HOOD_ALERTS_DISCORD_TOKEN` and the application id into `HOOD_ALERTS_DISCORD_APP_ID`. Slash
  commands register (guild-visible immediately) on startup.

Leaving either token unset disables that transport; the engine keeps running regardless.

### X (Twitter)

X is a broadcast-only transport: there is no inbound bot, so you cannot DM the account and get a
reply the way you can with Telegram or Discord. What it auto-posts is fixed at startup by
`HOOD_ALERTS_X_TOPICS` (default `launches,graduations,whales`) instead of `watch`/`unwatch`
commands, parsed through the same topic resolver the bots use. Pick exactly **one** of two modes
via `HOOD_ALERTS_X_MODE`; see `.env.example` for the full variable list.

**`official`**: the real X API v2, `POST /2/tweets`, signed with your own developer app's OAuth1
user-context credentials. This is the normal, ToS-compliant path, and it costs money: X gates
posting behind a paid API tier. Check current pricing at
[developer.x.com/en/portal/products/buy](https://developer.x.com/en/portal/products/buy) before
relying on it; it has changed before and can change again.

Setup: create an app at the [developer portal](https://developer.x.com/en/portal), generate a
consumer key and secret (`HOOD_ALERTS_X_API_KEY` / `HOOD_ALERTS_X_API_SECRET`), then generate an
access token and secret with **read and write** permissions (`HOOD_ALERTS_X_ACCESS_TOKEN` /
`HOOD_ALERTS_X_ACCESS_SECRET`). All four are required; hood-alerts signs every request itself with
Node's built-in `crypto` (HMAC-SHA1 per RFC 5849), no extra dependency.

**`xactions`**: posts through a self-hosted [XActions](https://github.com/nirholas/XActions)
instance instead of the official API: browser-automation driving your own X session cookie. Free,
no developer account, no paid tier. This is **not** the official API and carries real ToS risk;
run it on an account you are prepared to lose if X acts on that. Point `HOOD_ALERTS_XACTIONS_URL`
at your running instance and `HOOD_ALERTS_XACTIONS_TOKEN` at its bearer token. Posting is
async and job-queued: hood-alerts treats a 2xx from `POST {url}/api/posting/tweet` as "accepted", not
"delivered", and logs that delivery is not confirmed synchronously (the real xactions API responds
`{ operationId, status: "queued" }`, not a tweet id).

Both modes fail loudly: a configured mode missing any required credential logs a warning and
disables the X transport (Telegram, Discord, and the console transport keep running) instead of
crashing the process. Every X post is compacted to fit X's 280-character limit: title, the single
most important line, and the first link; only the text portion truncates, never the URL. Digests
(too many alerts to post individually) post the single most significant event plus a `(+N more)`
count, and log the full summarized batch, so nothing is silently dropped from the record even
though it is dropped from the post itself.

## Bot commands

Both bots share one command router (`src/commands/commands.ts`), so the UX is identical modulo
native slash-command vs `/command arg` syntax:

```
watch <what> [threshold]
  launches            every new token (add noxa/odyssey to filter)
  graduations         Odyssey curves migrating to Uniswap v3
  whales [usd]        trades >= usd, chain-wide (default 5000)
  premiums [pct]      Stock Token DEX premium/discount vs Chainlink (premium tier)
  rugs [pct]          liquidity-pull rug warnings (premium tier)
  <TICKER>            a Stock Token with a Chainlink feed: price moves + premium crossings (e.g. TSLA)
  <0x address>        a memecoin: whale trades, graduation, holders, liquidity

unwatch <what|all>    stop watching
list                  your subscriptions
threshold <what> <n>  change a subscription's threshold
digest on|off [min]   batch alerts into digests (default 60 min)
quiet <from> <to>     quiet hours in UTC (e.g. quiet 22 7); quiet off
premium               premium status + how to upgrade
help                  this message
```

In a group chat or server, `watch`, `unwatch`, `threshold`, `digest`, and `quiet` are restricted to
admins; `list`, `premium`, and `help` are open to everyone.

## Free vs premium

| | Free | Premium |
| --- | --- | --- |
| Subscriptions | 3 | Unlimited |
| Delivery | Batched to at most one immediate alert per 60s; extras fold into a digest | Real-time, subject only to quiet hours / digest mode you set |
| `premiums` (Stock Token arb signal) | Not available | Included |
| `rugs` (liquidity-pull warning) | Not available | Included |
| Price | Free | `HOOD_ALERTS_PREMIUM_PRICE_USDG` (default 5) USDG for `HOOD_ALERTS_PREMIUM_DAYS` (default 30) days |

Premium is paid on Robinhood Chain via **x402** using `hood402` (USDG,
EIP-3009 `transferWithAuthorization`, chain 4663). The bot's `premium` command hands back a
`POST /premium/activate?platform=...&chat=...` URL: the first request gets a 402 challenge with
payment instructions, and any x402 client (`hood402`, `x402-fetch`) that can sign a USDG
authorization completes the purchase. The entitlement never activates before the transfer settles
on-chain, so a signature alone buys nothing.

Purchases stay disabled (`503` plus setup instructions) until the instance sets `HOOD402_PAY_TO` and
either `HOOD402_FACILITATOR_URL` (delegates verification and settlement, no gas key on this box) or
`HOOD402_SETTLER_KEY` (this instance broadcasts the settlement itself). See `.env.example` for both
modes.

## HTTP API

The same process that runs the bots serves a small Hono app on `PORT` (default 8080):

| Endpoint | Method | Returns |
| --- | --- | --- |
| `/` | GET | service metadata and endpoint list |
| `/healthz` | GET | uptime, last detector event time, per-event-type counts, whether premium purchases are enabled |
| `/premium/status?platform=telegram\|discord\|console\|x&chat=<id>` | GET | `{ tier: 'free' \| 'premium', expiresAt }` for that chat |
| `/premium/activate?platform=...&chat=...` | POST | the x402 purchase flow: 402 challenge, then 200 + entitlement once payment settles |

## Example: previewing how a subscription gates alerts

`src/engine/gate.ts` and `src/engine/topics.ts` have no I/O and are safe to import standalone, for
example to preview how a threshold will gate before wiring a subscription. Save this as
`example.ts` in a checkout and run `npx tsx example.ts`:

```ts
import { gate } from './src/engine/gate.js'
import { resolveWatchTarget, parseTopic } from './src/engine/topics.js'

const target = resolveWatchTarget('whales') // { ok: true, topic: 'whales' }
if (target.ok) {
  const topic = parseTopic(target.topic) // { kind: 'whales' }
  const decision = gate(
    { premium: false, digest: false, quietStart: null, quietEnd: null, lastDeliveredAt: null, deliveredLastMinute: 0 },
    Math.floor(Date.now() / 1000),
  )
  console.log(topic, decision) // { kind: 'whales' } { action: 'deliver' }
}
```

A threshold typed after the target (`watch whales 10000`) is parsed separately by
`Commands.watch()`, not by `resolveWatchTarget` itself. Importing from `src/` works in a checkout but
is not a published API contract.

## Configuration

Every variable, its default, and what it controls: [`.env.example`](.env.example). A real
environment variable always wins over the same name in `.env`. Highlights:

- `HOOD_ALERTS_RPC_URL`: custom RPC; defaults to viem's public `robinhood` chain RPC.
- `HOOD_ALERTS_DB`: SQLite path (subscriptions, entitlements, dedup, delivery log), default `./data/hood-alerts.db`. `:memory:` works for tests.
- `PORT`: HTTP port, default 8080. `HOOD_ALERTS_PUBLIC_URL`: public base URL used in payment links.
- `LOG_LEVEL`: pino log level, default `info`.
- `HOOD_ALERTS_WHALE_FLOOR_USD` / `HOOD_ALERTS_WHALE_DEFAULT_USD`: engine-side emission floor vs.
  the default per-subscription threshold.
- `HOOD_ALERTS_PRICE_WINDOW_S` / `HOOD_ALERTS_PRICE_DEFAULT_PCT`: Chainlink rolling-window move
  detector.
- `HOOD_ALERTS_PREMIUM_POLL_S` / `HOOD_ALERTS_PREMIUM_DEFAULT_PCT`: Stock Token arb poll cadence
  and default ladder entry.
- `HOOD_ALERTS_RUG_DEFAULT_PCT`: default liquidity-pull threshold (percent of quote reserves).

## Development

```sh
npm ci
npm run typecheck   # tsc --noEmit, strict + exactOptionalPropertyTypes
npm test            # vitest, offline: no chain or bot credentials required
npm run build       # tsc -> dist/
```

`npm test` runs every suite except `tests/live/`. The `whale-classify` and `detectors` suites run
against **real captured mainnet event streams** in `tests/fixtures/` (real Uniswap v3 swaps, Odyssey
bonding-curve trades, and Chainlink prices). Refresh them any time with `npm run capture-fixtures`,
which re-reads live chain 4663.

`npm run test:live` and `npm run probe` exercise the live detector set against the real Robinhood
Chain RPC; they need network access and are not part of the offline suite. `npm run grant-premium`
comps or inspects a premium entitlement directly in the database, handy for testing premium
delivery before a payment rail is wired. It does not move funds.

### Sibling packages

`hoodchain`, `hoodkit`, and `hood402` are ordinary published npm dependencies, pinned by
`package.json` and the lockfile, so `npm ci` from a clean clone is all this repo needs. Their
sources are [`robinhood-chain-sdk`](https://github.com/nirholas/robinhood-chain-sdk),
[`robinhood-chain-kit`](https://github.com/nirholas/robinhood-chain-kit), and
[`robinhood-chain-x402`](https://github.com/nirholas/robinhood-chain-x402).

All three declare `viem` as a peer dependency, and this repo pins `viem` to one exact version, so
a single `viem` copy resolves for the whole tree and the client types line up on their own.
`src/premium/paywall.ts` hands real `createWalletClient` / `createPublicClient` instances straight
to `hood402`'s `PaywallEngine` with no cast, which is what makes a breaking change in that
interface show up as a build failure instead of being swallowed.

To develop against a local checkout of one of them, override it for your working copy only:

```sh
npm install ../robinhood-chain-x402   # or ../robinhood-chain-kit, ../robinhood-chain-sdk
```

Revert with `npm ci` before committing, so the lockfile keeps pointing at the published version.

## Deploy

hood-alerts is one long-running process (engine, HTTP server and both bots), so run it as a
service with a warm instance, not a job. The Docker build needs no special context, just this
directory:

```sh
docker build -t hood-alerts .
docker run -p 8080:8080 -v hood-alerts-data:/data hood-alerts

gcloud run deploy hood-alerts \
  --source . \
  --region us-central1 \
  --min-instances=1 --no-cpu-throttling --port=8080 \
  --set-env-vars=HOOD_ALERTS_TELEGRAM_TOKEN=...,HOOD_ALERTS_DISCORD_TOKEN=...,HOOD_ALERTS_DISCORD_APP_ID=...
```

Mount a volume at `/data` (the container's default `HOOD_ALERTS_DB` path) so subscriptions,
entitlements, and the delivery log survive restarts. The container answers `GET /healthz`;
`SIGTERM` and `SIGINT` flush pending digests before exit. Full self-host and premium-wiring guide:
the docs site.

## Docs site

`docs/` is a static, hand-built site (no framework, no build step), published with GitHub Pages
from the `main` branch at <https://nirholas.github.io/robinhood-chain-alert-bot/>. Pages:
[commands](https://nirholas.github.io/robinhood-chain-alert-bot/commands.html),
[premium](https://nirholas.github.io/robinhood-chain-alert-bot/premium.html) and
[self-host](https://nirholas.github.io/robinhood-chain-alert-bot/self-host.html). The landing page
renders a live premium and discount feed client-side straight from the public RPC (real Chainlink
feeds against real DEX pools, no server). You can also open `docs/index.html` locally.

## Architecture notes

- **The console transport is a log sink, not a subscriber.** It prints alerts for any chat on the
  `console` platform, but nothing creates such a chat on its own. A bare start with no bot token
  therefore proves detection through the `/healthz` counters, and `npm run probe` is the way to
  see alerts printed.
- **The entitlement never activates before settlement.** `PremiumPaywall.activate()` calls
  `hood402`'s verify-then-settle flow and only writes the entitlement row after the on-chain
  transfer succeeds.
- **Digest buffering is in-memory by design.** A restart loses at most one pending batch, never a
  subscription (subscriptions and the delivery log are in SQLite); `AlertEngine.stop()` flushes
  every buffered digest before shutdown.
- **Auto-tracked pools expire; watched pools do not.** A NOXA/Odyssey launch or graduation starts a
  24h rug-watch on its pool automatically; a user `watch 0x...` keeps that pool's liquidity monitor
  running indefinitely.

## Repo layout

```
src/index.ts                 CLI entry: wires config, db, engine, detectors, transports, HTTP server
src/env.ts, src/load-env.ts  load .env before anything else reads the environment
src/config.ts                environment -> validated Config
src/server.ts                Hono app: /, /healthz, /premium/status, /premium/activate
src/engine/                  event types, dedup fingerprinting, topic parsing/matching, the
                              digest buffer, the delivery gate, and the live detector set
src/engine/detectors/        pure per-signal detectors (price move, premium ladder, holder
                              milestones, liquidity pull, whale classification) plus live.ts,
                              which wires them to hoodchain/hoodkit streams
src/db/                      better-sqlite3 repositories: subscribers, entitlements, deliveries
src/premium/paywall.ts       the hood402 x402 purchase flow
src/transports/              Telegram (grammY), Discord (discord.js), X (OAuth1 API v2 or self-
                              hosted xactions), and console transports
src/commands/commands.ts     the shared, platform-neutral command router
src/format/cards.ts          alert -> platform-neutral card -> per-platform rendering
tests/                       vitest unit suite + tests/fixtures (real captured chain events) +
                             tests/live (opt-in on-chain reads)
scripts/                     capture-fixtures, live-probe, grant-premium (see Development above)
docs/                        static GitHub Pages site with a live client-side premium feed
plugins/hood-alerts/         Claude Code plugin skill that explains how to run the bot
Dockerfile                   one-container build (engine + both bots); build from this directory
```

## Notes

- **Stock Tokens.** Stock Tokens are tokenized debt securities (issuer: Robinhood Assets (Jersey)
  Ltd) and may not be offered, sold, or delivered to US persons (additional limits: Canada, UK,
  Switzerland). hood-alerts only ever displays price/premium data derived from public Chainlink
  feeds and DEX pools; it never facilitates acquiring a Stock Token.
- Not affiliated with Robinhood Markets, Inc.

## FAQ

### What does hood-alerts alert on?
Seven signals on Robinhood Chain (4663): new token launches (NOXA and The Odyssey), Odyssey bonding-curve graduations to Uniswap v3, whale trades, Stock Token price moves from Chainlink feeds, DEX premium or discount against Chainlink, holder-count milestones from Blockscout, and liquidity-pull rug warnings. The table above lists the topic name for each.

### Do I need a bot token to try it?
No. Without tokens the process still runs the detectors against the public RPC and serves `/healthz` on port 8080, where `eventCounts` and `lastEventAt` show detection working. Alerts are only delivered to chats that subscribed, so for visible output either add a Telegram or Discord token or run `npm run probe`, which prints what the detectors fire for 90 seconds with no database and no tokens.

### How do I set up the Telegram or Discord bot?
Telegram: create a bot with @BotFather and set `HOOD_ALERTS_TELEGRAM_TOKEN`. Discord: create an application in the Developer Portal, then set `HOOD_ALERTS_DISCORD_TOKEN` and `HOOD_ALERTS_DISCORD_APP_ID`. Each transport turns on when its variables are present, and the commands register on startup. Then send `watch launches` in a chat.

### How do I post alerts to X?
Set `HOOD_ALERTS_X_MODE` to `official` (X API v2 with your own OAuth1 credentials, which needs a paid posting tier) or `xactions` (a self-hosted XActions instance, free but not the official API). `HOOD_ALERTS_X_TOPICS` picks what is posted, default `launches,graduations,whales`. X cannot take commands, and posts are cut to fit 280 characters.

### What is free and what is premium?
Free gives 3 subscriptions and at most one immediate alert per 60 seconds, with extras folded into a digest, and excludes the `premiums` and `rugs` detectors. Premium is unlimited, real-time and includes both. The default price is 5 USDG for 30 days, set by `HOOD_ALERTS_PREMIUM_PRICE_USDG` and `HOOD_ALERTS_PREMIUM_DAYS`.

### How does a premium purchase work?
The `premium` command returns a `POST /premium/activate` URL. An x402 client such as `hood402` answers the 402 challenge by signing a USDG `transferWithAuthorization` on chain 4663, and the entitlement is written only after the transfer settles. Until the operator sets `HOOD402_PAY_TO` plus a facilitator URL or a settler key, the endpoint answers 503 with setup instructions.

### Which commands can I use?
`watch`, `unwatch`, `list`, `threshold`, `digest`, `quiet`, `premium` and `help`. You can watch a topic (`launches`, `graduations`, `whales`), a Stock Token ticker such as `TSLA`, or a token contract address. In groups, only admins can change settings.

### Where is data stored and how do I deploy it?
Subscriptions, entitlements, dedup keys and the delivery log live in one SQLite file at `HOOD_ALERTS_DB` (`/data/hood-alerts.db` in the Docker image, so mount a volume there). Run it as a single always-on instance, for example Docker or Cloud Run with `--min-instances=1 --no-cpu-throttling`.

### Does it need a paid RPC?
No. It defaults to the public Robinhood Chain RPC from viem's chain definition. Set `HOOD_ALERTS_RPC_URL` to use your own endpoint.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/robinhood-chain-alert-bot&type=Date)](https://www.star-history.com/#nirholas/robinhood-chain-alert-bot&Date)

<!-- three.ws:growth -->
## Support the project

If robinhood-chain-alert-bot saves you time, **[star it on GitHub](https://github.com/nirholas/robinhood-chain-alert-bot)**. Stars are how other developers and AI agents find the repositories worth trusting, and they cost you one click.

Know someone who would use it? [Post on X](https://twitter.com/intent/tweet?text=robinhood-chain-alert-bot%3A%20Real-time%20alert%20bot%20for%20Robinhood%20Chain%20-%20Telegram%2C%20Discord%2C%20and%20X%20(Twitter)&url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-alert-bot) · [Share on Bluesky](https://bsky.app/intent/compose?text=robinhood-chain-alert-bot%3A%20Real-time%20alert%20bot%20for%20Robinhood%20Chain%20-%20Telegram%2C%20Discord%2C%20and%20X%20(Twitter)%20https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-alert-bot) · [Share on LinkedIn](https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-alert-bot) · [Submit to Hacker News](https://news.ycombinator.com/submitlink?u=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-alert-bot&t=robinhood-chain-alert-bot%3A%20Real-time%20alert%20bot%20for%20Robinhood%20Chain%20-%20Telegram%2C%20Discord%2C%20and%20X%20(Twitter)) · [Share on Reddit](https://www.reddit.com/submit?url=https%3A%2F%2Fgithub.com%2Fnirholas%2Frobinhood-chain-alert-bot&title=robinhood-chain-alert-bot%3A%20Real-time%20alert%20bot%20for%20Robinhood%20Chain%20-%20Telegram%2C%20Discord%2C%20and%20X%20(Twitter))

## Built for AI agents too

Coding agents and LLM tooling can read this repo directly: [AGENTS.md](./AGENTS.md), [llms.txt](./llms.txt), [llms-full.txt](./llms-full.txt). Point an agent at `https://github.com/nirholas/robinhood-chain-alert-bot` and it has the context it needs.

## More from the same author

- [All repositories by nirholas](https://github.com/nirholas/nirholas#readme): the full catalog, grouped by topic
- [three.ws](https://three.ws): the platform for 3D AI agents with Solana wallets, a skill marketplace and x402 payments
- Questions or ideas: [open an issue](https://github.com/nirholas/robinhood-chain-alert-bot/issues) or [start a discussion](https://github.com/nirholas/robinhood-chain-alert-bot/discussions)

## Contributors

[![Contributors](https://contrib.rocks/image?repo=nirholas/robinhood-chain-alert-bot)](https://github.com/nirholas/robinhood-chain-alert-bot/graphs/contributors)

<!-- /three.ws:growth -->

<!-- nirholas:watermark -->

---

<p align="center">
  Built by <a href="https://github.com/nirholas"><b>nirholas</b></a> · <a href="https://x.com/nichxbt">@nichxbt</a> · <a href="https://github.com/nirholas">github.com/nirholas</a>
</p>

<!-- /nirholas:watermark -->
