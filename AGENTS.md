# AGENTS.md

Operating notes for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Everything here is derived from the files in the tree, so trust it over guesses, and update it when the facts change.

## What this repository is

`robinhood-chain-alert-bot` is a self-hosted alert bot for Robinhood Chain (chain ID 4663). One detection engine watches launches (NOXA and The Odyssey), graduations, whale trades, Stock Token price moves, DEX premium or discount against Chainlink, holder milestones and liquidity-pull rug warnings, and delivers them to Telegram, Discord and X. Free tier plus an x402 USDG premium tier.

- Repository name: `robinhood-chain-alert-bot`. npm package name: `hood-alerts` (version 0.2.0 was built from this code). Always give both names.
- A sibling repository, `robinhood-chain-alerts`, documents `hood-alerts@0.1.1`, a different earlier codebase. Do not copy code or docs between the two.
- Source: https://github.com/nirholas/robinhood-chain-alert-bot
- Docs site: https://nirholas.github.io/robinhood-chain-alert-bot/ (served from `docs/` by GitHub Pages)
- Language: TypeScript (ESM, strict), Node `^22.20.0 || >=24.5.0`
- License: MIT (see the LICENSE file)

## Repository layout

- `src/index.ts`: entry point. Wires config, SQLite, engine, live detectors, transports and the HTTP server. `src/env.ts` is imported first and loads `.env` through `src/load-env.ts`; real environment variables win.
- `src/config.ts`: environment to a validated `Config`. Every variable is documented in `.env.example`.
- `src/engine/`: event types, dedup fingerprints, topic parsing (`topics.ts`), the delivery gate (`gate.ts`), digest buffer, `engine.ts`.
- `src/engine/detectors/`: pure detectors (prices, premium ladder, holders, liquidity, whale classification) and `live.ts`, which wires them to `hoodchain` and `hoodkit` streams.
- `src/db/`: better-sqlite3 repositories for subscribers, entitlements and deliveries.
- `src/transports/`: Telegram (grammY), Discord (discord.js), X (OAuth1 API v2 or a self-hosted xactions instance) and console.
- `src/commands/commands.ts`: the platform-neutral command router shared by both bots.
- `src/premium/paywall.ts`: the `hood402` x402 purchase flow. The entitlement is written only after the transfer settles.
- `src/format/cards.ts`: alert to card to per-platform rendering.
- `src/server.ts`: Hono app with `/`, `/healthz`, `/premium/status`, `/premium/activate`.
- `tests/`: offline vitest suite, `tests/fixtures/` (real captured chain events), `tests/live/` (opt-in network tests).
- `scripts/`: `capture-fixtures`, `live-probe`, `grant-premium`.
- `docs/`: static GitHub Pages site (no build step). `plugins/hood-alerts/` and `.claude-plugin/`: Claude Code plugin packaging.

## Setup

```bash
npm ci
cp .env.example .env   # optional, every variable has a default
```

## Commands

| Task | Command |
|---|---|
| dev (watch) | `npm run dev` |
| build | `npm run build` (tsc to `dist/`) |
| start built | `npm start` |
| test (offline) | `npm test` |
| typecheck | `npm run typecheck` |
| live detection probe, read-only | `npm run probe` |
| live tests (network) | `npm run test:live` |
| refresh fixtures from chain | `npm run capture-fixtures` |
| comp or inspect premium in the DB | `npm run grant-premium -- <grant|revoke|status> <platform> <chatId>` |
| build image | `docker build -t hood-alerts .` |

`npm test` excludes `tests/live/`. There is no lint script. Run `npm test` and `npm run typecheck` before you consider a change finished. If a command fails on code you did not touch, say so instead of skipping it.

## Rules

- Never sign or send a transaction while testing. `HOOD402_SETTLER_KEY` makes the server broadcast settlements; do not set it, and do not call `/premium/activate` with a real signed payment.
- `.env` is gitignored. Never commit credentials; read configuration from environment variables.
- Keep user-facing docs links on `https://nirholas.github.io/robinhood-chain-alert-bot/` (`tests/docs-links.test.ts` pins this).
- Stock Token text in README and code is existing product copy about Robinhood Chain Stock Tokens. Leave it as is.
- TypeScript stays strict; do not loosen `tsconfig.json` to silence an error.
- Commit messages follow `type(scope): what changed and why a reader would care`.
- Update `README.md` in the same commit when behavior, commands or configuration change. No TODO comments, stubs or commented-out code.

## Where to raise things

- Bugs and feature requests: https://github.com/nirholas/robinhood-chain-alert-bot/issues
- Questions and ideas: https://github.com/nirholas/robinhood-chain-alert-bot/discussions
- Security issues: report privately at https://github.com/nirholas/robinhood-chain-alert-bot/security/advisories/new, never in a public issue.
