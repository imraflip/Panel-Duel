import { defineConfig } from 'vitest/config';

// The long booth test in real time, in the installed Google Chrome. Not part of npm test or npm run test:e2e.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/e2e/booth.long.ts'],
    globalSetup: ['tests/e2e/support/setup.ts'],
    testTimeout: 60 * 60_000,
    // Print every minute's line as it comes.
    disableConsoleIntercept: true,
  },
});
