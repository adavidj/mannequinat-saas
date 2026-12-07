type SentryDsn = {
  origin: string;
  projectId: string;
  publicKey: string;
};

function parseDsn(value: string | undefined): SentryDsn | null {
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

function randomHex(length: number): string {
  const bytes = new Uint8Array(length / 2);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Report d'erreurs côté serveur Next.js vers Sentry, sans SDK. Le DSN reste
 * une variable d'environnement serveur (`SENTRY_DSN`) : jamais exposé au
 * navigateur. Sans DSN, la fonction ne fait rien.
 */
export function captureWebException(
  error: unknown,
  context: Record<string, unknown> = {},
): void {
  const dsn = parseDsn(process.env.SENTRY_DSN);
  if (!dsn) {
    return;
  }
  const normalized = error instanceof Error ? error : new Error(String(error));
  const eventId = randomHex(32);
  const envelope = [
    JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
    JSON.stringify({ type: 'event', content_type: 'application/json' }),
    JSON.stringify({
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'javascript',
      environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
      release: process.env.SENTRY_RELEASE ?? 'modelbenin-web@0.1.0',
      logger: 'modelbenin-web',
      level: 'error',
      message: normalized.message,
      exception: {
        values: [{ type: normalized.name, value: normalized.message }],
      },
      extra: context,
    }),
  ].join('\n');

  const url = `${dsn.origin}/api/${dsn.projectId}/envelope/?sentry_version=7&sentry_key=${encodeURIComponent(
    dsn.publicKey,
  )}&sentry_client=modelbenin-web%2F0.1.0`;

  void fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/x-sentry-envelope' },
    body: envelope,
    signal: AbortSignal.timeout(5_000),
  }).catch(() => undefined);
}
