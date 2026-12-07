import { Injectable } from '@nestjs/common';

import { currentRequestId } from './request-context';
import { redact } from './redact';
import { StructuredLogger } from './structured-logger.service';

type Dsn = {
  origin: string;
  projectId: string;
  publicKey: string;
};

type CaptureContext = Record<string, unknown>;

/**
 * Envoi minimal d'événements vers Sentry, sans dépendance supplémentaire.
 *
 * L'API Sentry accepte un « envelope » JSON en HTTP : si `SENTRY_DSN` est
 * configuré, les erreurs 5xx et les échecs de webhook y sont poussés. Sans DSN,
 * le service reste inactif (aucun appel réseau) : les tests et la CI ne
 * dépendent donc pas de Sentry.
 */
@Injectable()
export class SentryService {
  private readonly dsn = parseDsn(process.env.SENTRY_DSN);
  private readonly environment = process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development';
  private readonly release = process.env.SENTRY_RELEASE ?? 'modelbenin-api@0.1.0';

  constructor(private readonly logger: StructuredLogger) {}

  get enabled(): boolean {
    return this.dsn !== null;
  }

  captureException(
    error: unknown,
    context: CaptureContext = {},
    level: 'error' | 'fatal' = 'error',
  ): void {
    const normalized = error instanceof Error ? error : new Error(String(error));
    const safeContext = redact(context) as Record<string, unknown>;
    this.send({
      level,
      message: normalized.message,
      exception: {
        values: [
          {
            type: normalized.name,
            value: normalized.message,
            stacktrace: { frames: parseStack(normalized.stack) },
          },
        ],
      },
      ...safeContext,
    });
  }

  captureMessage(message: string, level: 'warning' | 'error' = 'error', context: CaptureContext = {}): void {
    const safeContext = redact(context) as Record<string, unknown>;
    this.send({ level, message, ...safeContext });
  }

  private send(event: Record<string, unknown>): void {
    const dsn = this.dsn;
    if (!dsn) {
      return;
    }

    const eventId = randomHex(32);
    const now = new Date().toISOString();
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: now }),
      JSON.stringify({ type: 'event', content_type: 'application/json' }),
      JSON.stringify({
        event_id: eventId,
        timestamp: Date.now() / 1000,
        platform: 'node',
        environment: this.environment,
        release: this.release,
        logger: 'modelbenin-api',
        tags: {
          request_id: currentRequestId() ?? 'aucune',
          ...(event.tags as Record<string, string> | undefined),
        },
        ...event,
      }),
    ].join('\n');

    const url = `${dsn.origin}/api/${dsn.projectId}/envelope/?sentry_version=7&sentry_key=${encodeURIComponent(
      dsn.publicKey,
    )}&sentry_client=modelbenin-api%2F0.1.0`;

    // Best-effort : une panne de Sentry ne doit jamais casser une requête.
    void fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/x-sentry-envelope' },
      body: envelope,
      signal: AbortSignal.timeout(5_000),
    }).catch((error: unknown) => {
      this.logger.event('warn', 'sentry_delivery_failed', {
        reason: error instanceof Error ? error.message : 'erreur réseau',
      });
    });
  }
}

function parseDsn(value: string | undefined): Dsn | null {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value);
    const projectId = url.pathname.replace(/^\/+/, '');
    if (!url.username || !projectId) {
      return null;
    }
    return { origin: url.origin, projectId, publicKey: url.username };
  } catch {
    return null;
  }
}

function parseStack(stack: string | undefined): Array<Record<string, unknown>> {
  if (!stack) {
    return [];
  }
  return stack
    .split('\n')
    .slice(1, 21)
    .map((line) => line.trim())
    .filter((line) => line.startsWith('at '))
    .map((line) => ({ filename: line.replace(/^at\s+/, ''), function: '?' }));
}

function randomHex(length: number): string {
  const bytes = new Uint8Array(length / 2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
