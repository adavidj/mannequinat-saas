import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, ProfileVisibility } from '@prisma/client';

import { PrismaService } from '../../prisma/prisma.service';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { OrganizationsService } from '../organizations/organizations.service';
import {
  DISCOVERY_PROFILE_SELECT,
  type DiscoveryItem,
  toDiscoveryItem,
} from './discovery.presenter';
import {
  AddShortlistItemDto,
  CreateShortlistDto,
  OrganizationQueryDto,
  RenameShortlistDto,
  SavedProfilesQueryDto,
} from './dto/saved-profiles.dto';

export type ShortlistSummary = {
  id: string;
  name: string;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ShortlistDetail = ShortlistSummary & {
  items: Array<{
    id: string;
    note: string | null;
    createdAt: string;
    profile: DiscoveryItem;
  }>;
};

@Injectable()
export class SavedProfilesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly storage: ObjectStorageService,
    private readonly entitlements: EntitlementsService,
  ) {}

  async listFavorites(userId: string, query: SavedProfilesQueryDto) {
    await this.entitlements.assertCanManageFavorites(userId);
    const organization = await this.requireOrganization(userId, query.organizationId);
    const where: Prisma.ProfileFavoriteWhereInput = {
      organizationId: organization.id,
      profile: this.visibleProfileWhere(organization.id),
    };

    const [favorites, total] = await this.prisma.$transaction([
      this.prisma.profileFavorite.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: query.take,
        skip: query.skip,
        select: { profile: { select: DISCOVERY_PROFILE_SELECT } },
      }),
      this.prisma.profileFavorite.count({ where }),
    ]);

    const profiles = favorites.map((favorite) => favorite.profile);
    const favoriteIds = new Set(profiles.map((profile) => profile.id));
    const items = await Promise.all(
      profiles.map((profile) => toDiscoveryItem(profile, this.storage, favoriteIds)),
    );

    return { items, total, take: query.take, skip: query.skip };
  }

  async addFavorite(userId: string, profileId: string, query: OrganizationQueryDto) {
    await this.entitlements.assertCanManageFavorites(userId);
    const organization = await this.requireOrganization(userId, query.organizationId);
    await this.requireVisibleProfile(organization.id, profileId);

    await this.prisma.profileFavorite.upsert({
      where: {
        organizationId_profileId: { organizationId: organization.id, profileId },
      },
      update: {},
      create: { organizationId: organization.id, profileId },
    });
    return { favorite: true };
  }

  async removeFavorite(userId: string, profileId: string, query: OrganizationQueryDto) {
    await this.entitlements.assertCanManageFavorites(userId);
    const organization = await this.requireOrganization(userId, query.organizationId);
    await this.prisma.profileFavorite.deleteMany({
      where: { organizationId: organization.id, profileId },
    });
    return { favorite: false };
  }

  async listShortlists(userId: string, query: OrganizationQueryDto): Promise<ShortlistSummary[]> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId, query.organizationId);
    const shortlists = await this.prisma.shortlist.findMany({
      where: { organizationId: organization.id },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { items: true } },
      },
    });
    return shortlists.map((shortlist) => ({
      id: shortlist.id,
      name: shortlist.name,
      itemCount: shortlist._count.items,
      createdAt: shortlist.createdAt.toISOString(),
      updatedAt: shortlist.updatedAt.toISOString(),
    }));
  }

  async getShortlist(
    userId: string,
    shortlistId: string,
    query: OrganizationQueryDto,
  ): Promise<ShortlistDetail> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId, query.organizationId);
    const shortlist = await this.prisma.shortlist.findFirst({
      where: { id: shortlistId, organizationId: organization.id },
      select: {
        id: true,
        name: true,
        createdAt: true,
        updatedAt: true,
        items: {
          where: { profile: this.visibleProfileWhere(organization.id) },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            note: true,
            createdAt: true,
            profile: { select: DISCOVERY_PROFILE_SELECT },
          },
        },
      },
    });
    if (!shortlist) {
      throw new NotFoundException('Shortlist introuvable.');
    }

    const favorites = await this.prisma.profileFavorite.findMany({
      where: { organizationId: organization.id },
      select: { profileId: true },
    });
    const favoriteIds = new Set(favorites.map((favorite) => favorite.profileId));

    return {
      id: shortlist.id,
      name: shortlist.name,
      itemCount: shortlist.items.length,
      createdAt: shortlist.createdAt.toISOString(),
      updatedAt: shortlist.updatedAt.toISOString(),
      items: await Promise.all(
        shortlist.items.map(async (item) => ({
          id: item.id,
          note: item.note,
          createdAt: item.createdAt.toISOString(),
          profile: await toDiscoveryItem(item.profile, this.storage, favoriteIds),
        })),
      ),
    };
  }

  async createShortlist(
    userId: string,
    input: CreateShortlistDto,
  ): Promise<ShortlistSummary> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId, input.organizationId);
    try {
      const shortlist = await this.prisma.shortlist.create({
        data: { organizationId: organization.id, name: input.name },
      });
      return {
        id: shortlist.id,
        name: shortlist.name,
        itemCount: 0,
        createdAt: shortlist.createdAt.toISOString(),
        updatedAt: shortlist.updatedAt.toISOString(),
      };
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Une shortlist porte déjà ce nom.');
      }
      throw error;
    }
  }

  async renameShortlist(
    userId: string,
    shortlistId: string,
    input: RenameShortlistDto,
  ): Promise<ShortlistSummary> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId);
    const existing = await this.prisma.shortlist.findFirst({
      where: { id: shortlistId, organizationId: organization.id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Shortlist introuvable.');
    }
    try {
      const shortlist = await this.prisma.shortlist.update({
        where: { id: existing.id },
        data: { name: input.name },
        include: { _count: { select: { items: true } } },
      });
      return {
        id: shortlist.id,
        name: shortlist.name,
        itemCount: shortlist._count.items,
        createdAt: shortlist.createdAt.toISOString(),
        updatedAt: shortlist.updatedAt.toISOString(),
      };
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Une shortlist porte déjà ce nom.');
      }
      throw error;
    }
  }

  async deleteShortlist(userId: string, shortlistId: string): Promise<void> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId);
    const deleted = await this.prisma.shortlist.deleteMany({
      where: { id: shortlistId, organizationId: organization.id },
    });
    if (deleted.count === 0) {
      throw new NotFoundException('Shortlist introuvable.');
    }
  }

  async addShortlistItem(
    userId: string,
    shortlistId: string,
    input: AddShortlistItemDto,
  ): Promise<{ id: string; note: string | null }> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId);
    const shortlist = await this.prisma.shortlist.findFirst({
      where: { id: shortlistId, organizationId: organization.id },
      select: { id: true },
    });
    if (!shortlist) {
      throw new NotFoundException('Shortlist introuvable.');
    }
    await this.requireVisibleProfile(organization.id, input.profileId);

    const item = await this.prisma.shortlistItem.upsert({
      where: {
        shortlistId_profileId: { shortlistId: shortlist.id, profileId: input.profileId },
      },
      update: input.note === undefined ? {} : { note: input.note },
      create: {
        shortlistId: shortlist.id,
        profileId: input.profileId,
        note: input.note ?? null,
      },
    });
    await this.prisma.shortlist.update({
      where: { id: shortlist.id },
      data: { updatedAt: new Date() },
    });
    return { id: item.id, note: item.note };
  }

  async removeShortlistItem(
    userId: string,
    shortlistId: string,
    profileId: string,
  ): Promise<void> {
    await this.entitlements.assertCanManageShortlists(userId);
    const organization = await this.requireOrganization(userId);
    const shortlist = await this.prisma.shortlist.findFirst({
      where: { id: shortlistId, organizationId: organization.id },
      select: { id: true },
    });
    if (!shortlist) {
      throw new NotFoundException('Shortlist introuvable.');
    }
    const deleted = await this.prisma.shortlistItem.deleteMany({
      where: { shortlistId: shortlist.id, profileId },
    });
    if (deleted.count === 0) {
      throw new NotFoundException('Profil absent de cette shortlist.');
    }
  }

  private requireOrganization(userId: string, organizationId?: string) {
    return this.organizations.requireVerifiedRecruiterOrganization(userId, organizationId);
  }

  private visibleProfileWhere(organizationId: string): Prisma.ModelProfileWhereInput {
    return {
      visibility: { in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC] },
      NOT: { organizationBlocks: { some: { organizationId } } },
    };
  }

  private async requireVisibleProfile(organizationId: string, profileId: string) {
    const profile = await this.prisma.modelProfile.findFirst({
      where: { id: profileId, ...this.visibleProfileWhere(organizationId) },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Profil introuvable ou non visible.');
    }
    return profile;
  }
}
