import type { APIRequestContext, APIResponse } from '@playwright/test';

import {
  API_URL,
  TEST_PASSWORD,
  adminEmail,
  adminPassword,
  adminTotpSecret,
  uniqueEmail,
} from './env';
import { createTestImage } from './images';
import { generateTotp } from './totp';

export type AccountRole = 'MODELE' | 'AGENCE' | 'FORMATEUR';

export type Session = {
  email: string;
  password: string;
  userId: string;
  accessToken: string;
  refreshToken: string;
};

type RegisterPayload = {
  user: { id: string; email: string };
  accessToken: string;
  refreshToken: string;
  emailVerificationToken?: string;
};

type AuthPayload = RegisterPayload;

type LoginPayload = {
  challengeToken?: string;
  twoFactorSetupRequired?: boolean;
  user?: { id: string };
  accessToken?: string;
  refreshToken?: string;
};

async function json<T>(response: APIResponse, action: string): Promise<T> {
  if (!response.ok()) {
    throw new Error(`${action} a échoué (${response.status()}) : ${await response.text()}`);
  }
  return (await response.json()) as T;
}

export function authHeaders(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

export async function registerAccount(
  request: APIRequestContext,
  options: { email?: string; role: AccountRole; birthDate?: string },
): Promise<RegisterPayload> {
  const email = options.email ?? uniqueEmail(options.role.toLowerCase());
  const response = await request.post(`${API_URL}/auth/register`, {
    data: {
      email,
      password: TEST_PASSWORD,
      role: options.role,
      ...(options.role === 'MODELE' ? { birthDate: options.birthDate ?? '1995-05-05' } : {}),
    },
  });
  return json<RegisterPayload>(response, 'Inscription');
}

export async function verifyEmail(request: APIRequestContext, token: string): Promise<void> {
  const response = await request.post(`${API_URL}/auth/verify-email`, { data: { token } });
  await json(response, 'Vérification e-mail');
}

/**
 * Crée un compte dont l'adresse est déjà vérifiée. Utilisé pour préparer un
 * parcours sans refaire à chaque fois les écrans d'inscription.
 */
export async function createVerifiedAccount(
  request: APIRequestContext,
  options: { role: AccountRole; email?: string; birthDate?: string },
): Promise<Session> {
  const email = options.email ?? uniqueEmail(options.role.toLowerCase());
  const registered = await registerAccount(request, { ...options, email });
  if (!registered.emailVerificationToken) {
    throw new Error(
      "L'API n'a pas renvoyé de jeton de vérification : les e2e exigent un environnement hors production.",
    );
  }
  await verifyEmail(request, registered.emailVerificationToken);
  return {
    email,
    password: TEST_PASSWORD,
    userId: registered.user.id,
    accessToken: registered.accessToken,
    refreshToken: registered.refreshToken,
  };
}

async function completeTwoFactor(
  request: APIRequestContext,
  challengeToken: string,
  secret: string,
): Promise<AuthPayload> {
  const response = await request.post(`${API_URL}/auth/2fa/verify`, {
    data: { challengeToken, code: generateTotp(secret) },
  });
  return json<AuthPayload>(response, 'Vérification 2FA');
}

/**
 * Ouvre une session API. Les comptes administrateurs passent par le défi 2FA
 * avec le secret TOTP pré-enrôlé par le seed.
 */
export async function loginApi(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<Session> {
  const response = await request.post(`${API_URL}/auth/login`, { data: { email, password } });
  const payload = await json<LoginPayload>(response, 'Connexion');

  if (payload.challengeToken) {
    const session = await completeTwoFactor(request, payload.challengeToken, adminTotpSecret());
    return {
      email,
      password,
      userId: session.user.id,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
    };
  }

  if (!payload.user || !payload.accessToken || !payload.refreshToken) {
    throw new Error('Réponse de connexion inattendue.');
  }

  return {
    email,
    password,
    userId: payload.user.id,
    accessToken: payload.accessToken,
    refreshToken: payload.refreshToken,
  };
}

let cachedAdmin: Session | null = null;

export async function adminSession(request: APIRequestContext): Promise<Session> {
  if (cachedAdmin) {
    return cachedAdmin;
  }
  cachedAdmin = await loginApi(request, adminEmail(), adminPassword());
  return cachedAdmin;
}

export type ProfileOverrides = {
  displayName?: string;
  birthDate?: string;
  city?: string;
  heightCm?: number;
  chestCm?: number;
  waistCm?: number;
  hipsCm?: number;
  shoeSize?: number;
  visibility?: 'PRIVATE' | 'VERIFIED_AGENCIES' | 'PUBLIC';
  bio?: string;
  specialties?: string[];
  availability?: string | null;
};

export async function createProfile(
  request: APIRequestContext,
  session: Session,
  overrides: ProfileOverrides = {},
): Promise<void> {
  const response = await request.post(`${API_URL}/profiles/me`, {
    headers: authHeaders(session.accessToken),
    data: {
      displayName: overrides.displayName ?? 'Modèle E2E',
      birthDate: overrides.birthDate ?? '1995-05-05',
      city: overrides.city ?? 'Cotonou',
      heightCm: overrides.heightCm ?? 172,
      chestCm: overrides.chestCm ?? 84,
      waistCm: overrides.waistCm ?? 64,
      hipsCm: overrides.hipsCm ?? 90,
      shoeSize: overrides.shoeSize ?? 39,
      visibility: overrides.visibility ?? 'PRIVATE',
      bio: overrides.bio ?? 'Profil créé pour les parcours e2e.',
      specialties: overrides.specialties ?? ['PHOTO'],
      availability: overrides.availability ?? 'IMMEDIATE',
    },
  });
  await json(response, 'Création du profil');
}

export async function uploadPortrait(
  request: APIRequestContext,
  session: Session,
  kind = 'PORTRAIT',
): Promise<{ id: string }> {
  const response = await request.post(`${API_URL}/profiles/me/photos`, {
    headers: authHeaders(session.accessToken),
    multipart: {
      file: { name: 'portrait.png', mimeType: 'image/png', buffer: await createTestImage() },
      kind,
      visibilityConsent: 'true',
    },
  });
  return json<{ id: string }>(response, 'Upload de photo');
}

export async function createOrganization(
  request: APIRequestContext,
  session: Session,
  name: string,
): Promise<{ id: string; verificationStatus: string }> {
  const response = await request.post(`${API_URL}/organizations/me`, {
    headers: authHeaders(session.accessToken),
    data: { type: 'AGENCY', name, ifu: 'IFU-E2E-123456' },
  });
  return json<{ id: string; verificationStatus: string }>(response, 'Création organisation');
}

export async function verifyOrganization(
  request: APIRequestContext,
  admin: Session,
  organizationId: string,
): Promise<void> {
  const response = await request.patch(
    `${API_URL}/admin/organizations/${organizationId}/verification`,
    {
      headers: authHeaders(admin.accessToken),
      data: { verificationStatus: 'VERIFIED' },
    },
  );
  await json(response, 'Vérification organisation');
}

export type CastingPayload = {
  title: string;
  description: string;
  category: string;
  city: string;
  eventDate: string;
  applicationDeadline: string;
  remunerationType: string;
  remunerationDetail: string;
  openToBeginners: boolean;
  criteria?: Record<string, string>;
};

export async function createCasting(
  request: APIRequestContext,
  session: Session,
  payload: CastingPayload,
): Promise<{ id: string; status: string }> {
  const response = await request.post(`${API_URL}/organizations/me/castings`, {
    headers: authHeaders(session.accessToken),
    data: payload,
  });
  return json<{ id: string; status: string }>(response, 'Création casting');
}

export async function submitCasting(
  request: APIRequestContext,
  session: Session,
  castingId: string,
): Promise<void> {
  const response = await request.post(`${API_URL}/organizations/me/castings/${castingId}/submit`, {
    headers: authHeaders(session.accessToken),
  });
  await json(response, 'Soumission casting');
}

export async function publishCasting(
  request: APIRequestContext,
  admin: Session,
  castingId: string,
): Promise<void> {
  const response = await request.patch(`${API_URL}/admin/castings/${castingId}/review`, {
    headers: authHeaders(admin.accessToken),
    data: { decision: 'PUBLIE' },
  });
  await json(response, 'Publication casting');
}

export async function updateApplicationStatus(
  request: APIRequestContext,
  session: Session,
  castingId: string,
  applicationId: string,
  status: 'PRESELECTIONNEE' | 'RETENUE' | 'DECLINEE',
): Promise<void> {
  const response = await request.patch(
    `${API_URL}/organizations/me/castings/${castingId}/applications/${applicationId}/status`,
    { headers: authHeaders(session.accessToken), data: { status } },
  );
  await json(response, 'Mise à jour candidature');
}
