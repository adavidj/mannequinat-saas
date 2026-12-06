/**
 * Recalcule les tranches d'âge et de taille des profils existants.
 *
 * Les valeurs exactes restent chiffrées ; ce script les déchiffre uniquement
 * le temps du calcul et n'écrit que les tranches non sensibles. À lancer une
 * fois après le déploiement de la migration du lot 4.
 */
import { PrismaClient } from '@prisma/client';
import { deriveAgeBand, deriveHeightBand } from '@modelbenin/shared';

import { FieldEncryptionService } from '../src/common/crypto/field-encryption.service';
import { calculateAge } from '../src/common/utils/age';

const prisma = new PrismaClient();
const encryption = new FieldEncryptionService({
  dataEncryptionKey: process.env.DATA_ENCRYPTION_KEY ?? '',
} as never);

async function main(): Promise<void> {
  if (!process.env.DATA_ENCRYPTION_KEY) {
    throw new Error('DATA_ENCRYPTION_KEY est requis pour recalculer les tranches.');
  }

  const profiles = await prisma.modelProfile.findMany({
    select: { id: true, birthDateEncrypted: true, heightCmEncrypted: true },
  });

  let updated = 0;
  for (const profile of profiles) {
    try {
      const age = calculateAge(encryption.decrypt(profile.birthDateEncrypted));
      const height = profile.heightCmEncrypted
        ? Number(encryption.decrypt(profile.heightCmEncrypted))
        : null;
      await prisma.modelProfile.update({
        where: { id: profile.id },
        data: {
          ageBand: Number.isNaN(age) ? null : deriveAgeBand(age),
          heightBand: height === null || Number.isNaN(height) ? null : deriveHeightBand(height),
        },
      });
      updated += 1;
    } catch (error) {
      console.error(`Profil ${profile.id} ignoré :`, error);
    }
  }

  console.info(`${updated} profil(s) recalculé(s) sur ${profiles.length}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
