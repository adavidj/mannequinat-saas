import { randomUUID } from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

export type RequestContext = {
  requestId: string;
};

/**
 * Contexte de requête propagé sans le passer en paramètre partout : le journal
 * structuré et le report d'erreurs peuvent ainsi corréler une ligne de log, une
 * alerte et l'événement Sentry.
 */
const storage = new AsyncLocalStorage<RequestContext>();

export function runWithRequestContext<T>(callback: () => T): T {
  return storage.run({ requestId: randomUUID() }, callback);
}

export function currentRequestId(): string | null {
  return storage.getStore()?.requestId ?? null;
}

export function currentRequestContext(): RequestContext | null {
  return storage.getStore() ?? null;
}
