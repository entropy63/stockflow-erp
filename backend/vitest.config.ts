import { defineConfig } from 'vitest/config';
import { config } from 'dotenv';

// Tests run against a separate database (stockflow_test by default), which the
// global setup wipes, migrates and seeds before every run. Never point
// TEST_DATABASE_URL at a database whose data you want to keep.
config();
const devUrl = process.env.DATABASE_URL ?? '';
const testUrl =
  process.env.TEST_DATABASE_URL ?? devUrl.replace(/\/([^/?]+)(\?|$)/, '/stockflow_test$2');

// Global setup runs in this process, so point it at the test database too.
process.env.DATABASE_URL = testUrl;

export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.ts'],
    globals: true,
    globalSetup: ['test/global-setup.ts'],
    env: { NODE_ENV: 'test', DATABASE_URL: testUrl },
    // All files share one database, so run them one at a time.
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
