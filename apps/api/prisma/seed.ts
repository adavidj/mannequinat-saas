/**
 * Seed de développement.
 *
 * Le schéma MVP ne contient aucune donnée de référence métier : le seed reste
 * volontairement vide de contenu pour ne pas inventer de profils, d'agences ou
 * de tarifs. Il crée uniquement le compte administrateur à partir de
 * ADMIN_EMAIL / ADMIN_PASSWORD, indispensable pour accéder au back-office.
 */
import { PrismaClient, UserRole, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { createCipheriv, randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

/**
 * Chiffre le secret TOTP du compte administrateur de développement avec le
 * même algorithme que `FieldEncryptionService` (AES-256-GCM). Permet aux tests
 * e2e de se connecter au back-office sans enrôlement manuel.
 */
function encryptValue(plainText: string, keyBase64: string): string {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error('DATA_ENCRYPTION_KEY doit être une clé Base64 de 32 octets.');
  }
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  return [
    'v1',
    iv.toString('base64'),
    cipher.getAuthTag().toString('base64'),
    encrypted.toString('base64'),
  ].join(':');
}

async function seedAdmin(): Promise<boolean> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.info('ADMIN_EMAIL / ADMIN_PASSWORD absents : aucun compte admin semé.');
    return false;
  }
  if (password.length < 10) {
    throw new Error('ADMIN_PASSWORD doit contenir au moins 10 caractères.');
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  const totpSecret = process.env.ADMIN_TOTP_SECRET?.trim();
  const encryptionKey = process.env.DATA_ENCRYPTION_KEY;
  const twoFactor =
    totpSecret && encryptionKey
      ? {
          twoFactorSecretEncrypted: encryptValue(totpSecret, encryptionKey),
          twoFactorEnabledAt: new Date(),
        }
      : {};

  await prisma.user.upsert({
    where: { email },
    update: {
      passwordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      ...twoFactor,
    },
    create: {
      email,
      passwordHash,
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      ...twoFactor,
    },
  });
  console.info(`Compte administrateur prêt : ${email}`);
  return true;
}

async function main(): Promise<void> {
  const adminSeeded = await seedAdmin();
  const [users, organizations, conversations] = await Promise.all([
    prisma.user.count(),
    prisma.organization.count(),
    prisma.conversation.count(),
  ]);

  console.info(
    `Seed terminé : ${users} utilisateur(s)` +
      `${adminSeeded ? ' (admin inclus)' : ''}, ${organizations} organisation(s), ${conversations} conversation(s).`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Échec du seed :', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
