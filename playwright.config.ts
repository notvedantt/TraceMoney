import { defineConfig } from '@playwright/test'

const baseURL = 'http://localhost:4088'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    actionTimeout: 12000,
    baseURL,
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH }
  },
  webServer: [
    { command: 'node tests/e2e/supabase.mjs', port: 4067 },
    {
      command: 'npm run dev -- --hostname 127.0.0.1 --port 4088',
      url: baseURL + '/login',
      env: {
        NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:4067',
        NEXT_PUBLIC_SUPABASE_ANON_KEY: 'local-test-only',
        NEXT_TELEMETRY_DISABLED: '1'
      }
    }
  ]
})
