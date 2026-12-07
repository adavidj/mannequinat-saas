import { Injectable } from '@nestjs/common';

import { SentryService } from './sentry.service';
import { StructuredLogger } from './structured-logger.service';

/**
 * Alertes opérationnelles. Toute alerte est d'abord une ligne de log
 * structurée (`alert: true`) — un collecteur peut déclencher une notification
 * dessus — puis, si Sentry est configuré, un événement Sentry avec le tag
 * `alert`. Les erreurs 5xx et les échecs de webhook passent par ici.
 */
@Injectable()
export class AlertsService {
  constructor(
    private readonly logger: StructuredLogger,
    private readonly sentry: SentryService,
  ) {}

  raise(event: string, message: string, fields: Record<string, unknown> = {}): void {
    this.logger.event('error', 'alert', { alert: event, message, ...fields });
    this.sentry.captureMessage(message, 'error', {
      tags: { alert: event },
      extra: fields,
    });
  }
}
