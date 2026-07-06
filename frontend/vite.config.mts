/// <reference types="vitest" />

import angular from '@analogjs/vite-plugin-angular'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  plugins: [angular()],
  resolve: {
    alias: {
      '@domain': fileURLToPath(new URL('./src/app/domain', import.meta.url)),
      '@application': fileURLToPath(new URL('./src/app/application', import.meta.url)),
      '@infrastructure': fileURLToPath(new URL('./src/app/infrastructure', import.meta.url)),
      ...(mode === 'test'
        ? {
            'primeng/editor': fileURLToPath(
              new URL('./src/testing/primeng-editor.mock.ts', import.meta.url),
            ),
          }
        : {}),
    },
  },
  test: {
    globals: true,
    setupFiles: ['src/test-setup.ts'],
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
    reporters: ['default'],
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: './coverage',
      include: ['src/app/**/*.ts'],
      exclude: [
        'src/app/**/*.spec.ts',
        'src/app/**/*.routes.ts',
        'src/app/**/*.config.ts',
        'src/app/domain/**/*.ts',
      ],
    },
  },
  define: {
    'import.meta.vitest': mode !== 'production',
  },
}))
