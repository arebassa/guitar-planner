import { setupZoneTestEnv } from 'jest-preset-angular/setup-env/zone'

if (!globalThis.structuredClone) {
  globalThis.structuredClone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
}

setupZoneTestEnv({
  teardown: { destroyAfterEach: true },
})
