import { defineConfig } from 'vitest/config';

/**
 * La couverture est mesurée sur la logique métier : les services qui portent
 * les règles (droits, quotas, cycle de facturation, candidatures…). Les
 * contrôleurs, DTO et fichiers de câblage Nest ne sont pas comptés.
 *
 * Seuils bloquants : le lot 5 exige 60 % sur la logique métier. La base
 * actuelle est au-dessus ; toute baisse fait échouer la CI.
 */
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/**/*.service.ts'],
      thresholds: {
        statements: 60,
        branches: 60,
        functions: 60,
        lines: 60,
      },
    },
  },
});
