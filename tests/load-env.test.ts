import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { loadDotEnv } from '../src/load-env.js'

describe('loadDotEnv', () => {
  let dir: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hood-alerts-env-'))
  })

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true })
  })

  it('fills in values from the .env file so the documented cp .env.example .env step takes effect', () => {
    const file = join(dir, '.env')
    writeFileSync(file, 'PORT=9191\nHOOD_ALERTS_DB=:memory:\n')
    const env: NodeJS.ProcessEnv = {}
    expect(loadDotEnv(file, env)).toBe(true)
    expect(env.PORT).toBe('9191')
    expect(env.HOOD_ALERTS_DB).toBe(':memory:')
  })

  it('lets a variable already in the environment win over the file', () => {
    const file = join(dir, '.env')
    writeFileSync(file, 'PORT=9191\n')
    const env: NodeJS.ProcessEnv = { PORT: '7000' }
    loadDotEnv(file, env)
    expect(env.PORT).toBe('7000')
  })

  it('does nothing when there is no .env file', () => {
    const env: NodeJS.ProcessEnv = {}
    expect(loadDotEnv(join(dir, 'missing.env'), env)).toBe(false)
    expect(env).toEqual({})
  })
})
