export const TEST_DATABASE = 'guitar_planner_test'

/**
 * The integration tests empty tables, so only the test database is accepted
 * (ADR-0043). The URL is never echoed: it carries the password.
 */
export function assertTestDatabase(url) {
  let name
  try {
    name = decodeURIComponent(new URL(url).pathname.slice(1))
  } catch {
    name = ''
  }
  if (name === TEST_DATABASE) return
  throw new Error(
    `Refusing to run: the tests delete data and DATABASE_URL points at ${name ? `"${name}"` : 'no database that can be identified'}, ` +
      `not "${TEST_DATABASE}". Use \`npm test\` (or \`npm test -- <filter>\`), which loads .env.test.`,
  )
}
