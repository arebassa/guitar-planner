import '@angular/compiler'
import '@analogjs/vitest-angular/setup-zone'
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed'

if (!globalThis.structuredClone) {
  globalThis.structuredClone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T
}

// jsdom doesn't implement ResizeObserver (used by FretboardSvgComponent for
// Maximized Fretboard Sizing, issue #375) — a no-op stub is enough for specs,
// which drive size changes directly through inputs/signals, not real resize.
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
}

setupTestBed({
  zoneless: false,
  teardown: { destroyAfterEach: true },
})
