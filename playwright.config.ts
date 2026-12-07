import { existsSync } from 'node:fs';
import path from 'node:path';

import { defineConfig, devices } from '@playwright/test';

/**
 * Les parcours e2e ont besoin des mêmes variables que l'API et le web. En
 * développement, elles vivent dans le `.env` du monorepo ; en CI elles sont
 * fournies par le job. Charger le fichier ici évite de dupliquer la
 * configuration dans chaque commande `pnpm`.
 */
for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate);
    break;
  }
}

const webUrl = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const apiUrl =
  process.env.E2E_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export default defineConfig({
  testDir: './e2e',
  // Les parcours partagent la base locale et les compteurs de rate limiting :
  // les exécuter en série rend les échecs reproductibles.
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI
    ? [['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: webUrl,
    locale: 'fr-FR',
    timezoneId: 'Africa/Porto-Novo',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: process.env.E2E_NO_SERVER
    ? undefined
    : [
        {
          command: 'pnpm --filter @modelbenin/api dev',
          url: `${apiUrl}/health`,
          reuseExistingServer: !process.env.CI,
          timeout: 180_000,
        },
        {
          command: 'pnpm --filter @modelbenin/web dev',
          url: webUrl,
          reuseExistingServer: !process.env.CI,
          timeout: 240_000,
        },
      ],
});
