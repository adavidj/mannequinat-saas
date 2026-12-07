import { NextResponse } from 'next/server';

import { captureWebException } from '@/shared/lib/telemetry';

export const dynamic = 'force-dynamic';

/**
 * Point d'entrée des erreurs du navigateur (voir `global-error.tsx`).
 * On n'accepte qu'un message court : pas de pile d'appels, pas de donnée
 * personnelle, pas de corps de formulaire.
 */
export async function POST(request: Request): Promise<Response> {
  if (process.env.SENTRY_DSN) {
    const body = (await request.json().catch(() => null)) as { message?: unknown; path?: unknown } | null;
    const message =
      typeof body?.message === 'string' ? body.message.slice(0, 500) : 'Erreur client inconnue';
    captureWebException(new Error(message), {
      source: 'browser',
      path: typeof body?.path === 'string' ? body.path.slice(0, 300) : undefined,
    });
  }
  return new NextResponse(null, { status: 204 });
}
