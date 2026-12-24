import { assertTestDatabase } from './assert-test-database.mjs'

// Runs once before any test file, however vitest was started.
export default function setup() {
  assertTestDatabase(process.env.DATABASE_URL)
}
