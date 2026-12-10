import { existsSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { Commands } from '../src/commands/commands.js'
import type { Config } from '../src/config.js'
import { EntitlementRepo } from '../src/db/entitlements.js'
import { openDb, type Db } from '../src/db/index.js'
import { SubscriberRepo } from '../src/db/subscribers.js'
import { AlertEngine } from '../src/engine/engine.js'
import type { LiveDetectors } from '../src/engine/detectors/live.js'
import { PremiumPaywall } from '../src/premium/paywall.js'
import { buildApp } from '../src/server.js'

/** Pages path of the published docs site. It is the repository name, not the npm name. */
const SITE = 'https://nirholas.github.io/robinhood-chain-alert-bot/'

const DETECTORS = {
  whaleFloorUsd: 1000,
  whaleDefaultUsd: 5000,
  priceWindowS: 900,
  priceDefaultPct: 2,
  premiumPollS: 60,
  premiumDefaultPct: 2,
  rugDefaultPct: 30,
}

function makeConfig(overrides: Partial<Config> = {}): Config {
  return {
    rpcUrl: undefined,
    dbPath: ':memory:',
    port: 8080,
    publicUrl: 'http://localhost:8080',
    telegramToken: null,
    discordToken: null,
    discordAppId: null,
    xMode: undefined,
    xApiKey: null,
    xApiSecret: null,
    xAccessToken: null,
    xAccessSecret: null,
    xactionsUrl: null,
    xactionsToken: null,
    xTopics: [],
    premiumRail: 'hood402',
    payTo: null,
    facilitatorUrl: null,
    settlerKey: null,
    premiumPriceUsdg: '5',
    premiumDays: 30,
    detectors: DETECTORS,
    ...overrides,
  }
}

/** A docs link the service hands to users must resolve to a page that ships in docs/. */
function expectLivePage(url: string): void {
  expect(url.startsWith(SITE)).toBe(true)
  const page = url.slice(SITE.length)
  expect(existsSync(new URL(`../docs/${page || 'index.html'}`, import.meta.url))).toBe(true)
}

let db: Db

beforeEach(() => {
  db = openDb(':memory:')
})

afterEach(() => {
  db.close()
})

describe('docs links the service gives to users', () => {
  it('GET / points at the published docs site', async () => {
    const engine = new AlertEngine(db, DETECTORS)
    const app = buildApp({
      config: makeConfig(),
      engine,
      detectors: { lastEventAt: null, eventCounts: {} } as unknown as LiveDetectors,
      paywall: { enabled: false } as unknown as PremiumPaywall,
      startedAt: 0,
    })
    const body = (await (await app.request('/')).json()) as { docs: string }
    expectLivePage(body.docs)
  })

  it('the 503 from an unconfigured /premium/activate points at the self-host guide', async () => {
    const paywall = new PremiumPaywall(makeConfig(), new EntitlementRepo(db))
    const result = await paywall.activate('telegram', 'chat-1', undefined, 'http://localhost:8080/premium/activate')
    expect(result.status).toBe(503)
    expectLivePage((result.body as { docs: string }).docs)
  })

  it('the premium command ends with a link to the premium guide', () => {
    const commands = new Commands({
      subscribers: new SubscriberRepo(db),
      entitlements: new EntitlementRepo(db),
      config: makeConfig({ payTo: '0x4022de2D36C334E73C7a108805Cea11C0564f402', facilitatorUrl: 'https://facilitator.example' }),
      notifyWatchChange: () => undefined,
    })
    const reply = commands.handle({ platform: 'telegram', chatId: 'chat-1', isGroup: false, isAdmin: false }, 'premium', [])
    const link = /Guide: (\S+)/.exec(reply.text)?.[1]
    expect(link).toBeDefined()
    expectLivePage(link as string)
  })
})
