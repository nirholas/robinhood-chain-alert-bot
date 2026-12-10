import { loadDotEnv } from './load-env.js'

// Imported first by the entry point so every later module, including the logger, sees `.env`.
loadDotEnv()
