import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'clientes-chromium',
      testMatch: /clientes\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:3001',
      },
    },
    {
      name: 'proveedores-chromium',
      testMatch: /proveedores\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:3002',
      },
    },
    {
      name: 'colaboradores-chromium',
      testMatch: /colaboradores\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:3003',
      },
    },
  ],
  webServer: [
    {
      command: 'npm run start -w @1515/clientes',
      url: 'http://127.0.0.1:3001/login',
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        PORTAL_E2E_FIXTURE_MODE: '1',
        CF_PAGES: '0',
      },
    },
    {
      command: 'npm run start -w @1515/proveedores',
      url: 'http://127.0.0.1:3002/login',
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        PORTAL_E2E_FIXTURE_MODE: '1',
        CF_PAGES: '0',
      },
    },
    {
      command: 'npm run start -w @1515/colaboradores',
      url: 'http://127.0.0.1:3003/login',
      reuseExistingServer: false,
      timeout: 90_000,
      env: {
        PORTAL_E2E_FIXTURE_MODE: '1',
        CF_PAGES: '0',
      },
    },
  ],
});
