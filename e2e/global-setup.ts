/**
 * The tests create data and do not always remove it all, so they only run against
 * the E2E stack, never the development or real-use one.
 */
export default function globalSetup(): void {
  const expected = { BASE_URL: 'e2e-frontend', API_URL: 'e2e-backend' }
  for (const [name, host] of Object.entries(expected)) {
    const value = process.env[name]
    if (value && new URL(value).hostname !== host) {
      throw new Error(`Refusing to run: ${name} is "${value}", the E2E tests only use ${host}.`)
    }
  }
}
