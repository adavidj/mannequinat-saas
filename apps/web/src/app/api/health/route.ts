import { NextResponse } from 'next/server';

import { API_URL } from '@/shared/lib/api-url';

export const dynamic = 'force-dynamic';

/**
 * Sonde du site : relaie l'état de l'API pour que l'hébergeur ne serve pas une
 * page d'erreur alors que la base est indisponible. 503 si l'API ne répond pas.
 */
export async function GET(): Promise<Response> {
  try {
    const response = await fetch(`${API_URL}/health`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    });
    const payload = (await response.json().catch(() => null)) as unknown;
    return NextResponse.json(
      { service: 'modelbenin-web', api: payload ?? { status: 'inconnu' } },
      { status: response.ok ? 200 : 503 },
    );
  } catch {
    return NextResponse.json(
      { service: 'modelbenin-web', status: 'degraded', api: { status: 'injoignable' } },
      { status: 503 },
    );
  }
}
