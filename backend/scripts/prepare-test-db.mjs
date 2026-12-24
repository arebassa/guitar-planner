import { assertTestDatabase } from './assert-test-database.mjs'
import { ensureDatabase } from './ensure-database.mjs'

const testUrl = process.env.DATABASE_URL

// Safety net: this creates databases and runs `migrate deploy`.
assertTestDatabase(testUrl)
await ensureDatabase(testUrl)
