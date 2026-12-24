import { configDefaults, defineConfig } from 'vitest/config'
import { fileURLToPath } from 'url'
import { dirname, resolve } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  test: {
    environment: 'node',
    // The tests delete data: nothing runs unless the database is the test one.
    globalSetup: [resolve(__dirname, 'scripts/vitest-global-setup.mjs')],
    // dist/ holds stale compiled copies of the tests.
    exclude: [...configDefaults.exclude, 'dist/**'],
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/**/*.ts'],
      exclude: [
        'src/__tests__/**',
        'src/domain/model/**',
        'src/domain/ports/**',
        'src/infrastructure/entrypoints/index.ts',
      ],
    },
  },
  resolve: {
    alias: {
      '@domain': resolve(__dirname, 'src/domain'),
      '@application': resolve(__dirname, 'src/application'),
      '@infrastructure': resolve(__dirname, 'src/infrastructure'),
    },
  },
})
