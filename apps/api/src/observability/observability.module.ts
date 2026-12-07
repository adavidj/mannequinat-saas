import { Global, Module } from '@nestjs/common';

import { AlertsService } from './alerts.service';
import { SentryService } from './sentry.service';
import { StructuredLogger } from './structured-logger.service';

/**
 * Module transversal : journal structuré, report Sentry et alertes. Global pour
 * que les passerelles (webhook de paiement) et le filtre d'exceptions puissent
 * l'injecter sans dupliquer les providers.
 */
@Global()
@Module({
  providers: [StructuredLogger, SentryService, AlertsService],
  exports: [StructuredLogger, SentryService, AlertsService],
})
export class ObservabilityModule {}
