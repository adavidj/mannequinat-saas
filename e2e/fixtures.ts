import { expect, test as base } from '@playwright/test';

import { API_URL } from './helpers/env';

/**
 * Attend que l'API réponde avant d'exécuter un parcours. Playwright démarre les
 * serveurs web et API en parallèle : le premier rendu du web peut donc tomber
 * avant que l'API n'écoute. Cette attente évite un échec intermittent.
 */
export const test = base.extend<{ apiReady: void }>({
  apiReady: [
    async ({ request }, use) => {
      await expect
        .poll(
          async () => {
            try {
              const response = await request.get(`${API_URL}/health`, { timeout: 2_000 });
              return response.ok();
            } catch {
              return false;
            }
          },
          { timeout: 120_000, intervals: [500, 1_000, 2_000, 5_000] },
        )
        .toBe(true);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
