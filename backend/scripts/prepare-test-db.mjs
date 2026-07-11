import { execSync } from 'node:child_process'
import { Client } from 'pg'

const testUrl = process.env.DATABASE_URL
if (!testUrl) {
  throw new Error(
    'DATABASE_URL not set — expected .env.test to be loaded (node --import ./scripts/load-test-env.mjs)',
  )
}

const url = new URL(testUrl)
const dbName = url.pathname.slice(1)

// Safety net: this script creates databases and runs `migrate deploy` — refuse
// to run against anything that isn't clearly the test database, so a future
// env-loading regression fails loudly instead of silently touching dev/prod.
if (!dbName.includes('test')) {
  throw new Error(
    `Refusing to run: DATABASE_URL resolved to "${dbName}", which doesn't look like a test database. ` +
      'Check that .env.test is actually being loaded (dotenv override) before this script runs.',
  )
}

const adminUrl = new URL(testUrl)
adminUrl.pathname = '/postgres'

const client = new Client({ connectionString: adminUrl.toString() })
await client.connect()
try {
  await client.query(`CREATE DATABASE "${dbName}"`)
  console.log(`✓ created test database "${dbName}"`)
} catch (err) {
  if (err.code === '42P04') {
    console.log(`✓ test database "${dbName}" already exists`)
  } else {
    throw err
  }
} finally {
  await client.end()
}

execSync('node node_modules/.bin/prisma migrate deploy', { stdio: 'inherit', env: process.env })
