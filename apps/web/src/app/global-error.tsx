'use client';

import { useEffect } from 'react';

/**
 * Filet de sécurité global : une erreur de rendu non capturée est signalée à
 * `/api/telemetry` (qui la relaie à Sentry) puis on propose de recharger.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: error.message,
        path: window.location.pathname,
      }),
      keepalive: true,
    }).catch(() => undefined);
  }, [error]);

  return (
    <html lang="fr">
      <body style={{ fontFamily: 'system-ui, sans-serif', padding: '3rem', lineHeight: 1.6 }}>
        <h1>Une erreur inattendue est survenue</h1>
        <p>L’incident a été signalé. Vous pouvez recharger la page pour réessayer.</p>
        <button type="button" onClick={reset}>
          Recharger
        </button>
      </body>
    </html>
  );
}
