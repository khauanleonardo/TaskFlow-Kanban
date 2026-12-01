import { defineConfig, devices } from '@playwright/test';
import fs from 'node:fs';

// Lê o e-mail e a senha do usuário de teste (arquivo fora do GitHub - Slide 15)
if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile('e2e/.env');
  } catch (e) {}
}

if (!process.env.E2E_EMAIL && fs.existsSync('e2e/.env')) {
  const lines = fs.readFileSync('e2e/.env', 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.replace(/^\uFEFF/, '').trim();
    if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
      const idx = trimmed.indexOf('=');
      process.env[trimmed.slice(0, idx).trim()] = trimmed.slice(idx + 1).trim();
    }
  }
}

export default defineConfig({
  testDir: './e2e',
  timeout: 30000,
  expect: {
    timeout: 10000,
  },
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    env: { VITE_BASE_URL_API: 'http://localhost:3001' },
  },
});
