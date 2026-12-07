export const API_URL = (
  process.env.E2E_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:3001'
).replace(/\/+$/, '');

export const WEB_URL = (process.env.E2E_BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');

export const TEST_PASSWORD = 'MotDePasse2026!';

export function uniqueEmail(prefix: string): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${suffix}@e2e.modelbenin.test`;
}

export function adminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim() || 'admin@modelbenin.local';
}

export function adminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'AdminLocal2026!';
}

export function adminTotpSecret(): string {
  const secret = process.env.ADMIN_TOTP_SECRET?.trim();
  if (!secret) {
    throw new Error(
      'ADMIN_TOTP_SECRET est obligatoire pour les parcours e2e administrateur (voir .env.example).',
    );
  }
  return secret;
}
