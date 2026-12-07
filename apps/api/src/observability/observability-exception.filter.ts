import {
  Catch,
  HttpException,
  HttpStatus,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';

import { AlertsService } from './alerts.service';
import { currentRequestId } from './request-context';
import { StructuredLogger } from './structured-logger.service';

/**
 * Journalise chaque exception en JSON et déclenche une alerte pour tout 5xx.
 * La réponse renvoyée reste celle de Nest pour les exceptions HTTP ; une erreur
 * inattendue ne divulgue jamais son message interne au client.
 */
@Catch()
export class ObservabilityExceptionFilter implements ExceptionFilter {
  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly logger: StructuredLogger,
    private readonly alerts: AlertsService,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const { httpAdapter } = this.adapterHost;
    const context = host.switchToHttp();
    const request = context.getRequest<{
      method?: string;
      path?: string;
      url?: string;
    }>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const method = request.method ?? 'GET';
    const path = request.path ?? (request.url ?? '').split('?')[0] ?? '/';
    const requestId = currentRequestId() ?? undefined;

    const body =
      exception instanceof HttpException
        ? normalizeHttpResponse(exception.getResponse())
        : { statusCode: status, message: 'Internal server error' };

    this.logger.event(status >= 500 ? 'error' : 'warn', 'http_exception', {
      method,
      path,
      status,
      requestId,
      error: exception instanceof Error ? exception.message : String(exception),
      ...(status >= 500 && exception instanceof Error ? { stack: exception.stack } : {}),
    });

    if (status >= 500) {
      this.alerts.raise('http_5xx', `Erreur ${status} sur ${method} ${path}`, {
        method,
        path,
        status,
        requestId,
      });
    }

    httpAdapter.reply(context.getResponse(), body, status);
  }
}

function normalizeHttpResponse(response: string | object): Record<string, unknown> {
  if (typeof response === 'string') {
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: response };
  }
  const body = response as Record<string, unknown>;
  return {
    statusCode: typeof body.statusCode === 'number' ? body.statusCode : undefined,
    ...body,
  };
}
