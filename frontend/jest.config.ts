import type { Config } from 'jest'

const config: Config = {
  preset: 'jest-preset-angular',
  setupFilesAfterEnv: ['<rootDir>/setup-jest.ts'],
  testEnvironment: 'jsdom',
  extensionsToTreatAsEsm: ['.ts'],
  // Only transform our own TypeScript source files — Angular/PrimeNG are pre-compiled ESM
  transform: {
    '^.+\\.ts$': [
      'jest-preset-angular',
      { tsconfig: '<rootDir>/tsconfig.spec.json', useESM: true },
    ],
  },
  transformIgnorePatterns: ['node_modules/'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@domain/(.*)$': '<rootDir>/src/app/domain/$1',
    '^@application/(.*)$': '<rootDir>/src/app/application/$1',
    '^@infrastructure/(.*)$': '<rootDir>/src/app/infrastructure/$1',
  },
}

export default config
