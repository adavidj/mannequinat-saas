import { ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HealthController } from '../src/modules/health/health.controller';
import { AlertsService } from '../src/observability/alerts.service';
import { redact } from '../src/observability/redact';
import { SentryService } from '../src/observability/sentry.service';
import { StructuredLogger } from '../src/observability/structured-logger.service';

const logger = new StructuredLogger();

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('HealthController', () => {
  it('signale un état sain quand la base répond', async () => {
    const prisma = { $queryRawUnsafe: vi.fn(async () => [{ '?column?': 1 }]) };
    const controller = new HealthController(prisma as never);

    const result = await controller.check();

    expect(result.status).toBe('ok');
    expect(result.checks.database.status).toBe('up');
  });

  it('renvoie 503 quand la base est injoignable', async () => {
    const prisma = { $queryRawUnsafe: vi.fn(async () => Promise.reject(new Error('connexion refusée'))) };
    const controller = new HealthController(prisma as never);

    await expect(controller.check()).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});

describe('redact', () => {
  it('masque les secrets et les données personnelles', () => {
    const result = redact({
      authorization: 'Bearer secret',
      password: 'motdepasse',
      email: 'modele@example.com',
      heightCm: 175,
      nested: { token: 'abc', safe: 'ok' },
    }) as Record<string, unknown>;

    expect(result.authorization).toBe('[masqué]');
    expect(result.password).toBe('[masqué]');
    expect(result.email).toBe('[masqué]');
    expect(result.heightCm).toBe('[masqué]');
    expect((result.nested as Record<string, unknown>).token).toBe('[masqué]');
    expect((result.nested as Record<string, unknown>).safe).toBe('ok');
  });
});

describe('SentryService', () => {
  it("n'envoie rien sans DSN", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const sentry = new SentryService(logger);

    sentry.captureException(new Error('boum'));

    expect(sentry.enabled).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('envoie une enveloppe Sentry quand un DSN est configuré', () => {
    vi.stubEnv('SENTRY_DSN', 'https://clepublique@o123.ingest.sentry.io/456');
    const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    const sentry = new SentryService(logger);

    sentry.captureException(new Error('erreur 5xx'), { method: 'GET', path: '/profiles' });

    expect(sentry.enabled).toBe(true);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain('/api/456/envelope/');
    expect(init.method).toBe('POST');
    expect(String(init.body)).toContain('erreur 5xx');
  });
});

describe('AlertsService', () => {
  it('journalise et transmet une alerte', () => {
    vi.stubEnv('SENTRY_DSN', 'https://clepublique@o123.ingest.sentry.io/456');
    const fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchSpy);
    const alerts = new AlertsService(logger, new SentryService(logger));

    alerts.raise('webhook_signature_invalid', 'Signature invalide', { provider: 'fedapay' });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(String((fetchSpy.mock.calls[0] as unknown as [string, RequestInit])[1].body)).toContain(
      'webhook_signature_invalid',
    );
  });
});
