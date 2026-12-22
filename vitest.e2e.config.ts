import { defineConfig } from 'vitest/config';

// Browser tests of the built game, in the installed Google Chrome.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/e2e/*.e2e.ts'],
    globalSetup: ['tests/e2e/support/setup.ts'],
    testTimeout: 120_000,
    // One tab at a time: Chrome only draws the one in front.
    fileParallelism: false,
  },
});
