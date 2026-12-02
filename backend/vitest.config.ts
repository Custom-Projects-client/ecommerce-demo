import { defineConfig } from 'vitest/config';
import { config } from 'dotenv';

// Tests always use the dedicated test database from .env.test, never the dev database.
const testEnv = config({ path: '.env.test', override: true }).parsed ?? {};

export default defineConfig({
  test: {
    environment: 'node',
    env: testEnv,
    globalSetup: './tests/global-setup.ts',
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
