import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'

/**
 * Load KEY=value pairs from a dotenv file into `env`. Variables that are already set win over the
 * file, so a real environment (Docker, Cloud Run, a shell export) always overrides `.env`. This is
 * what makes `cp .env.example .env` take effect for `npm start`, `npm run dev` and `npx hood-alerts`.
 * Returns false when the file does not exist.
 */
export function loadDotEnv(path: string = '.env', env: NodeJS.ProcessEnv = process.env): boolean {
  if (!existsSync(path)) return false
  const parsed = parseEnv(readFileSync(path, 'utf8'))
  for (const [name, value] of Object.entries(parsed)) {
    if (env[name] === undefined) env[name] = value
  }
  return true
}
