// START_MODULE_CONTRACT
//   ID: M-E2E-PLAYWRIGHT-CONFIG
//   PURPOSE: Конфигурация Playwright для сквозных тестов чата
//   SCOPE: Один проект chromium, отчёт списком, базовый URL фронтенда
//   DEPENDS: none
//   ROLE: CONFIG
//   MAP_MODE: SUMMARY
// END_MODULE_CONTRACT

import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_WEB_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
  },
})
