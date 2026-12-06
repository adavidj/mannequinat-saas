import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ModelProfile, Prisma, ProfileLevel, ProfileVisibility } from '@prisma/client';
import {
  type AgeBand,
  type HeightBand,
  type ProfileAvailability,
  type ProfileExternalLinks,
  type ProfileSpecialty,
  deriveAgeBand,
  deriveHeightBand,
} from '@modelbenin/shared';

import { AuditService } from '../../audit/audit.service';
import { FieldEncryptionService } from '../../common/crypto/field-encryption.service';
import { calculateAge } from '../../common/utils/age';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { CreateProfileDto, UpdateProfileDto } from './dto/profile.dto';
import { hasApprovedGuidedPortfolio } from './portfolio-requirements';

type AuditContext = {
  ipAddress?: string | null;
  userAgent?: string | null;
};

type OwnerProfile = {
  id: string;
  level: ProfileLevel;
  displayName: string;
  birthDate: string;
  city: string;
  heightCm: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  shoeSize: number | null;
  visibility: ProfileVisibility;
  bio: string | null;
  ageBand: AgeBand | null;
  heightBand: HeightBand | null;
  specialties: ProfileSpecialty[];
  externalLinks: ProfileExternalLinks | null;
  availability: ProfileAvailability | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class ProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: FieldEncryptionService,
    private readonly audit: AuditService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async createOwnedProfile(
    userId: string,
    input: CreateProfileDto,
    context: AuditContext,
  ): Promise<OwnerProfile> {
    const existing = await this.prisma.modelProfile.findUnique({ where: { userId } });
    if (existing) {
      throw new ConflictException('Un profil modèle existe déjà pour ce compte.');
    }

    const age = this.assertAdultBirthDate(input.birthDate);

    if ((input.visibility ?? ProfileVisibility.PRIVATE) !== ProfileVisibility.PRIVATE) {
      throw new ForbiddenException(
        'Le profil doit rester privé jusqu’à l’approbation des trois photos guidées.',
      );
    }

    const profile = await this.prisma.modelProfile.create({
      data: {
        userId,
        level: ProfileLevel.DEBUTANT,
        displayName: input.displayName,
        birthDateEncrypted: this.encryption.encrypt(input.birthDate),
        city: input.city,
        heightCmEncrypted: this.encryptOptionalNumber(input.heightCm),
        chestCmEncrypted: this.encryptOptionalNumber(input.chestCm),
        waistCmEncrypted: this.encryptOptionalNumber(input.waistCm),
        hipsCmEncrypted: this.encryptOptionalNumber(input.hipsCm),
        shoeSizeEncrypted: this.encryptOptionalNumber(input.shoeSize),
        visibility: input.visibility ?? ProfileVisibility.PRIVATE,
        bio: input.bio,
        ageBand: deriveAgeBand(age),
        heightBand: input.heightCm === undefined ? null : deriveHeightBand(input.heightCm),
        specialties: input.specialties ?? [],
        externalLinks:
          input.externalLinks === undefined
            ? undefined
            : (input.externalLinks as Prisma.InputJsonValue),
        availability: input.availability ?? null,
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'profile.create',
      entityType: 'model_profile',
      entityId: profile.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return this.toOwnerProfile(profile);
  }

  async getOwnedProfile(userId: string): Promise<OwnerProfile> {
    const profile = await this.prisma.modelProfile.findUnique({ where: { userId } });
    if (!profile) {
      throw new NotFoundException('Profil modèle introuvable.');
    }
    return this.toOwnerProfile(profile);
  }

  async stats(userId: string): Promise<{
    totalViews: number;
    viewsLast30Days: number;
    organizations: number;
    generatedAt: string;
  }> {
    await this.entitlements.assertCanViewStats(userId);
    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Profil modèle introuvable.');
    }

    const since = new Date();
    since.setDate(since.getDate() - 30);
    since.setHours(0, 0, 0, 0);

    const [totalViews, viewsLast30Days, organizations] = await this.prisma.$transaction([
      this.prisma.profileView.count({ where: { profileId: profile.id } }),
      this.prisma.profileView.count({
        where: { profileId: profile.id, viewedOn: { gte: since } },
      }),
      this.prisma.profileView.findMany({
        where: { profileId: profile.id },
        distinct: ['organizationId'],
        select: { organizationId: true },
      }),
    ]);

    return {
      totalViews,
      viewsLast30Days,
      organizations: organizations.length,
      generatedAt: new Date().toISOString(),
    };
  }

  async updateOwnedProfile(
    userId: string,
    input: UpdateProfileDto,
    context: AuditContext,
  ): Promise<OwnerProfile> {
    const existing = await this.prisma.modelProfile.findUnique({ where: { userId } });
    if (!existing) {
      throw new NotFoundException('Profil modèle introuvable.');
    }

    if (input.birthDate) {
      this.assertAdultBirthDate(input.birthDate);
    }

    if (input.visibility) {
      await this.assertVisibilityAllowed(existing.id, existing.level, input.visibility);
    }

    const profile = await this.prisma.modelProfile.update({
      where: { userId },
      data: {
        displayName: input.displayName,
        birthDateEncrypted: input.birthDate ? this.encryption.encrypt(input.birthDate) : undefined,
        city: input.city,
        heightCmEncrypted:
          input.heightCm === undefined ? undefined : this.encryptOptionalNumber(input.heightCm),
        chestCmEncrypted:
          input.chestCm === undefined ? undefined : this.encryptOptionalNumber(input.chestCm),
        waistCmEncrypted:
          input.waistCm === undefined ? undefined : this.encryptOptionalNumber(input.waistCm),
        hipsCmEncrypted:
          input.hipsCm === undefined ? undefined : this.encryptOptionalNumber(input.hipsCm),
        shoeSizeEncrypted:
          input.shoeSize === undefined ? undefined : this.encryptOptionalNumber(input.shoeSize),
        visibility: input.visibility,
        bio: input.bio,
        ageBand: input.birthDate
          ? deriveAgeBand(calculateAge(input.birthDate))
          : undefined,
        heightBand: input.heightCm === undefined ? undefined : deriveHeightBand(input.heightCm),
        specialties: input.specialties,
        externalLinks:
          input.externalLinks === undefined
            ? undefined
            : (input.externalLinks as Prisma.InputJsonValue),
        availability: input.availability,
      },
    });

    // Le consentement de visibilité est porté par les photos : quand le modèle
    // change son réglage, toutes ses photos suivent immédiatement, sans
    // re-téléversement. C'est une action explicite du modèle.
    if (input.visibility && input.visibility !== existing.visibility) {
      await this.prisma.photo.updateMany({
        where: { profileId: existing.id },
        data: {
          visibilityConsent: input.visibility,
          visibilityConsentAt: new Date(),
        },
      });
    }

    await this.audit.log({
      actorId: userId,
      action: 'profile.update',
      entityType: 'model_profile',
      entityId: profile.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return this.toOwnerProfile(profile);
  }

  private assertAdultBirthDate(birthDate: string): number {
    const age = calculateAge(birthDate);
    if (Number.isNaN(age)) {
      throw new BadRequestException('Date de naissance invalide.');
    }
    if (age < 18) {
      throw new ForbiddenException(
        'Seuls les majeurs de 18 ans et plus sont autorisés sur la plateforme.',
      );
    }
    return age;
  }

  private async assertVisibilityAllowed(
    profileId: string,
    level: ProfileLevel,
    visibility: ProfileVisibility,
  ): Promise<void> {
    if (level === ProfileLevel.DEBUTANT && visibility === ProfileVisibility.PUBLIC) {
      throw new ForbiddenException('Un profil débutant ne peut jamais être public.');
    }

    if (visibility === ProfileVisibility.PRIVATE) {
      return;
    }

    const approvedPhotos = await this.prisma.photo.findMany({
      where: {
        profileId,
        moderationStatus: 'APPROVED',
      },
      select: { kind: true },
    });
    if (!hasApprovedGuidedPortfolio(approvedPhotos.map((photo) => photo.kind))) {
      throw new ForbiddenException(
        'La visibilité nécessite un portrait, une photo en pied de face et une photo en pied de profil approuvés.',
      );
    }
  }

  private encryptOptionalNumber(value: number | undefined): string | undefined {
    return value === undefined ? undefined : this.encryption.encrypt(value.toString());
  }

  private decryptOptionalNumber(value: string | null): number | null {
    if (!value) {
      return null;
    }
    const decrypted = Number(this.encryption.decrypt(value));
    if (!Number.isInteger(decrypted)) {
      throw new Error('Valeur chiffrée de mensuration invalide.');
    }
    return decrypted;
  }

  private toOwnerProfile(profile: ModelProfile): OwnerProfile {
    return {
      id: profile.id,
      level: profile.level,
      displayName: profile.displayName,
      birthDate: this.encryption.decrypt(profile.birthDateEncrypted),
      city: profile.city,
      heightCm: this.decryptOptionalNumber(profile.heightCmEncrypted),
      chestCm: this.decryptOptionalNumber(profile.chestCmEncrypted),
      waistCm: this.decryptOptionalNumber(profile.waistCmEncrypted),
      hipsCm: this.decryptOptionalNumber(profile.hipsCmEncrypted),
      shoeSize: this.decryptOptionalNumber(profile.shoeSizeEncrypted),
      visibility: profile.visibility,
      bio: profile.bio,
      ageBand: (profile.ageBand as AgeBand | null) ?? null,
      heightBand: (profile.heightBand as HeightBand | null) ?? null,
      specialties: profile.specialties as ProfileSpecialty[],
      externalLinks: (profile.externalLinks as ProfileExternalLinks | null) ?? null,
      availability: (profile.availability as ProfileAvailability | null) ?? null,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }
}
