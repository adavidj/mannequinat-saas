import type { NextFunction, Request, Response } from 'express';

import { currentRequestId, runWithRequestContext } from './request-context';
import { StructuredLogger } from './structured-logger.service';

/**
 * Attribue un identifiant de requête, l'expose dans l'en-tête `x-request-id`
 * et journalise une ligne d'accès JSON en fin de réponse. Le chemin seul est
 * journalisé : la chaîne de requête peut contenir un jeton de vérification.
 */
export function createRequestLoggingMiddleware(logger: StructuredLogger) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const startedAt = process.hrtime.bigint();
    runWithRequestContext(() => {
      const requestId = currentRequestId();
      if (requestId) {
        response.setHeader('x-request-id', requestId);
      }

      response.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
        logger.event(response.statusCode >= 500 ? 'error' : 'info', 'http_request', {
          method: request.method,
          path: request.path,
          status: response.statusCode,
          durationMs: Math.round(durationMs),
          requestId,
        });
      });

      next();
    });
  };
}
