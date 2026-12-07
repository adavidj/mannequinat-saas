import { captureWebException } from '@/shared/lib/telemetry';

/**
 * Hook d'instrumentation Next.js : les erreurs de rendu serveur (y compris les
 * routes API et les server actions) sont remontées à Sentry si `SENTRY_DSN` est
 * configuré. Le contexte est limité à la route et à la méthode : aucun corps
 * de requête n'est envoyé.
 */
export function register(): void {
  // Aucun instrumentation client requis : les erreurs navigateur passent par
  // `global-error.tsx` puis `/api/telemetry`.
}

export function onRequestError(
  error: unknown,
  request: { path?: string; method?: string },
  context: { routerKind?: string; routePath?: string; routeType?: string },
): void {
  captureWebException(error, {
    path: request?.path,
    method: request?.method,
    routerKind: context?.routerKind,
    routePath: context?.routePath,
    routeType: context?.routeType,
  });
}
