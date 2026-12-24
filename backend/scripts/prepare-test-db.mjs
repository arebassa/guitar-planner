import { execSync } from 'node:child_process'
import { Client } from 'pg'
import { assertTestDatabase } from './assert-test-database.mjs'

const testUrl = process.env.DATABASE_URL
if (!testUrl) {
  throw new Error(
    'DATABASE_URL not set — expected .env.test to be loaded (node --import ./scripts/load-test-env.mjs)',
  )
}

const url = new URL(testUrl)
const dbName = url.pathname.slice(1)

// Safety net: this script creates databases and runs `migrate deploy`.
assertTestDatabase(testUrl)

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
