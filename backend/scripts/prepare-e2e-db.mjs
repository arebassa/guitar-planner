import { execSync } from 'node:child_process'
import { assertDatabaseName, E2E_DATABASE } from './assert-test-database.mjs'
import { ensureDatabase } from './ensure-database.mjs'

// Run by the e2e-backend service before it starts (ADR-0048, issue #555).
const url = process.env.DATABASE_URL
assertDatabaseName(url, E2E_DATABASE, 'this is the E2E backend')
await ensureDatabase(url)
execSync('npx prisma db seed', { stdio: 'inherit', env: process.env })
