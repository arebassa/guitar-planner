import '@angular/compiler'
import '@analogjs/vitest-angular/setup-zone'
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed'

if (!globalThis.structuredClone) {
  globalThis.structuredClone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
}

setupTestBed({
  zoneless: false,
  teardown: { destroyAfterEach: true },
})
