export const TEST_DATABASE = 'guitar_planner_test'
export const E2E_DATABASE = 'guitar_planner_e2e'

/** Throws unless the URL names exactly `expected`. The URL is never echoed: it carries the password. */
export function assertDatabaseName(url, expected, why) {
  let name
  try {
    name = decodeURIComponent(new URL(url).pathname.slice(1))
  } catch {
    name = ''
  }
  if (name === expected) return
  throw new Error(
    `Refusing to run: ${why} and DATABASE_URL points at ${name ? `"${name}"` : 'no database that can be identified'}, ` +
      `not "${expected}".`,
  )
}

/** The integration tests empty tables, so only the test database is accepted (ADR-0043). */
export function assertTestDatabase(url) {
  assertDatabaseName(
    url,
    TEST_DATABASE,
    'the tests delete data (run them with `npm test` or `npm test -- <filter>`)',
  )
}
