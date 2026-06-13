/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // Watchman on Windows/OneDrive can omit newly added test files (e.g. operator/__tests__).
  watchman: false,
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js'],
  setupFiles: ['<rootDir>/src/__tests__/env.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  forceExit: true,
  transform: {
    '^.+\.ts$': ['ts-jest', {
      tsconfig: {
        types: ['node', 'jest'],
        rootDir: '.',
      },
    }],
  },
};
