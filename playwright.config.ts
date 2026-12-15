import { defineConfig } from '@playwright/test';

const puerto = '4187';
const baseURL = 'http://127.0.0.1:' + puerto;

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.e2e.ts',
  workers: 1,
  timeout: 45000,
  retries: 0,
  use: { baseURL, browserName: 'chromium' },
  webServer: {
    command: 'npm start',
    url: baseURL + '/api/salud',
    env: { NODE_ENV: 'test', DB_EN_MEMORIA: '1', PORT: puerto },
    reuseExistingServer: false,
  },
});
