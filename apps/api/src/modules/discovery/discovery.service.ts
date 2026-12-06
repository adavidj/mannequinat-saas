import { ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, ProfileVisibility } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { OrganizationsService } from '../organizations/organizations.service';
import {
  DISCOVERY_PROFILE_SELECT,
  type DiscoveryProfileRecord,
  toDiscoveryItem,
} from './discovery.presenter';
import { SearchModelsDto } from './dto/search-models.dto';

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly storage: ObjectStorageService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async searchForVerifiedOrganization(userId: string, filters: SearchModelsDto) {
    const organization = await this.organizations.requireVerifiedRecruiterOrganization(
      userId,
      filters.organizationId,
    );

    const effective = await this.entitlements.resolve(userId);
    const advancedRequested = Boolean(
      filters.ageBand || filters.heightBand || filters.specialty || filters.availability,
    );
    if (advancedRequested && !effective.entitlements.advancedFilters) {
      throw new ForbiddenException(
        'Les filtres avancés (âge, taille, spécialité, disponibilité) sont inclus dans la formule Recruteur Business.',
      );
    }

    const level = filters.level ?? filters.experience;
    const where: Prisma.ModelProfileWhereInput = {
      visibility: { in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC] },
      ...(filters.city ? { city: { contains: filters.city, mode: 'insensitive' } } : {}),
      ...(level ? { level } : {}),
      ...(filters.ageBand ? { ageBand: filters.ageBand } : {}),
      ...(filters.heightBand ? { heightBand: filters.heightBand } : {}),
      ...(filters.specialty ? { specialties: { has: filters.specialty } } : {}),
      ...(filters.availability ? { availability: filters.availability } : {}),
      ...(filters.q ? { displayName: { contains: filters.q, mode: 'insensitive' } } : {}),
      // Une agence bloquée par le modèle ne doit plus voir son profil.
      NOT: { organizationBlocks: { some: { organizationId: organization.id } } },
    };

    const [profiles, total] = await this.prisma.$transaction([
      this.prisma.modelProfile.findMany({
        where,
        select: DISCOVERY_PROFILE_SELECT,
        orderBy: { updatedAt: 'desc' },
        take: filters.take,
        skip: filters.skip,
      }),
      this.prisma.modelProfile.count({ where }),
    ]);

    const favoriteIds = await this.favoriteIdsFor(
      organization.id,
      profiles,
      effective.entitlements.favorites,
    );
    const items = await Promise.all(
      profiles.map((profile) => toDiscoveryItem(profile, this.storage, favoriteIds)),
    );

    await this.recordProfileViews(
      profiles.map((profile) => profile.id),
      organization.id,
    );

    return { items, total, take: filters.take, skip: filters.skip };
  }

  async favoriteIdsFor(
    organizationId: string,
    profiles: Array<Pick<DiscoveryProfileRecord, 'id'>>,
    favoritesEnabled: boolean,
  ): Promise<Set<string>> {
    if (!favoritesEnabled || profiles.length === 0) {
      return new Set();
    }
    const favorites = await this.prisma.profileFavorite.findMany({
      where: {
        organizationId,
        profileId: { in: profiles.map((profile) => profile.id) },
      },
      select: { profileId: true },
    });
    return new Set(favorites.map((favorite) => favorite.profileId));
  }

  /**
   * Enregistre une vue par organisation et par jour. Une panne de statistiques
   * ne doit jamais empêcher la découverte de fonctionner.
   */
  private async recordProfileViews(profileIds: string[], organizationId: string): Promise<void> {
    if (profileIds.length === 0) {
      return;
    }
    const now = new Date();
    const viewedOn = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    try {
      await this.prisma.profileView.createMany({
        data: profileIds.map((profileId) => ({ profileId, organizationId, viewedOn })),
        skipDuplicates: true,
      });
    } catch {
      // Les statistiques sont best-effort : la recherche reste prioritaire.
    }
  }
}
