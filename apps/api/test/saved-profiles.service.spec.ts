import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProfileLevel } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { SavedProfilesService } from '../src/modules/discovery/saved-profiles.service';

function profileRecord() {
  return {
    id: 'profile-1',
    displayName: 'Awa',
    city: 'Cotonou',
    level: ProfileLevel.CONFIRME,
    bio: null,
    ageBand: '21-25',
    heightBand: '175-179',
    specialties: ['DEFILE'],
    availability: 'IMMEDIATE',
    externalLinks: null,
    photos: [],
  };
}

function createService() {
  const prisma = {
    profileFavorite: {
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      upsert: vi.fn().mockResolvedValue({ id: 'favorite-1' }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    modelProfile: {
      findFirst: vi.fn().mockResolvedValue({ id: 'profile-1' }),
    },
    shortlist: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    shortlistItem: {
      upsert: vi.fn().mockResolvedValue({ id: 'item-1', note: null }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const organizations = {
    requireVerifiedRecruiterOrganization: vi.fn().mockResolvedValue({ id: 'organization-1' }),
  };
  const storage = {
    createDownloadUrl: vi.fn().mockResolvedValue({
      url: 'https://storage.example.test/signed',
      expiresAt: new Date('2026-12-06T00:05:00.000Z'),
    }),
  };
  const entitlements = {
    assertCanManageFavorites: vi.fn().mockResolvedValue(undefined),
    assertCanManageShortlists: vi.fn().mockResolvedValue(undefined),
  };
  return {
    service: new SavedProfilesService(
      prisma as never,
      organizations as never,
      storage as never,
      entitlements as never,
    ),
    prisma,
    organizations,
    storage,
    entitlements,
  };
}

describe('SavedProfilesService', () => {
  it('refuse les favoris hors formule', async () => {
    const { service, entitlements, prisma } = createService();
    entitlements.assertCanManageFavorites.mockRejectedValue(
      new ForbiddenException('Favoris réservés.'),
    );

    await expect(service.listFavorites('user-1', { take: 20, skip: 0 })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.profileFavorite.findMany).not.toHaveBeenCalled();
  });

  it('ajoute un favori à l’organisation vérifiée, jamais à une autre', async () => {
    const { service, prisma, organizations } = createService();

    await service.addFavorite('user-1', 'profile-1', { organizationId: 'organization-2' });

    expect(organizations.requireVerifiedRecruiterOrganization).toHaveBeenCalledWith(
      'user-1',
      'organization-2',
    );
    expect(prisma.modelProfile.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'profile-1',
        visibility: { in: ['VERIFIED_AGENCIES', 'PUBLIC'] },
        NOT: { organizationBlocks: { some: { organizationId: 'organization-1' } } },
      },
      select: { id: true },
    });
    expect(prisma.profileFavorite.upsert).toHaveBeenCalledWith({
      where: {
        organizationId_profileId: { organizationId: 'organization-1', profileId: 'profile-1' },
      },
      update: {},
      create: { organizationId: 'organization-1', profileId: 'profile-1' },
    });
  });

  it('refuse de mettre en favori un profil privé ou bloqué', async () => {
    const { service, prisma } = createService();
    prisma.modelProfile.findFirst.mockResolvedValue(null);

    await expect(
      service.addFavorite('user-1', 'profile-1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.profileFavorite.upsert).not.toHaveBeenCalled();
  });

  it('liste les favoris visibles de la seule organisation courante', async () => {
    const { service, prisma } = createService();
    prisma.profileFavorite.findMany.mockResolvedValue([{ profile: profileRecord() }]);
    prisma.profileFavorite.count.mockResolvedValue(1);

    const result = await service.listFavorites('user-1', { take: 20, skip: 0 });

    expect(prisma.profileFavorite.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'organization-1',
          profile: expect.objectContaining({
            visibility: { in: ['VERIFIED_AGENCIES', 'PUBLIC'] },
          }),
        }),
      }),
    );
    expect(result.items[0]?.id).toBe('profile-1');
  });

  it('ne lit une shortlist que dans l’organisation qui la possède', async () => {
    const { service, prisma } = createService();

    await expect(
      service.getShortlist('user-1', 'shortlist-1', {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shortlist.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'shortlist-1', organizationId: 'organization-1' },
      }),
    );
  });

  it('refuse un profil non visible dans une shortlist', async () => {
    const { service, prisma } = createService();
    prisma.shortlist.findFirst.mockResolvedValue({ id: 'shortlist-1' });
    prisma.modelProfile.findFirst.mockResolvedValue(null);

    await expect(
      service.addShortlistItem('user-1', 'shortlist-1', { profileId: 'profile-1' }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shortlistItem.upsert).not.toHaveBeenCalled();
  });

  it('ajoute un élément à une shortlist possédée et rafraîchit sa date', async () => {
    const { service, prisma } = createService();
    prisma.shortlist.findFirst.mockResolvedValue({ id: 'shortlist-1' });

    const item = await service.addShortlistItem('user-1', 'shortlist-1', {
      profileId: 'profile-1',
      note: 'À rappeler',
    });

    expect(prisma.shortlistItem.upsert).toHaveBeenCalledWith({
      where: {
        shortlistId_profileId: { shortlistId: 'shortlist-1', profileId: 'profile-1' },
      },
      update: { note: 'À rappeler' },
      create: { shortlistId: 'shortlist-1', profileId: 'profile-1', note: 'À rappeler' },
    });
    expect(prisma.shortlist.update).toHaveBeenCalled();
    expect(item.id).toBe('item-1');
  });

  it('supprime une shortlist uniquement dans l’organisation courante', async () => {
    const { service, prisma } = createService();

    await service.deleteShortlist('user-1', 'shortlist-1');

    expect(prisma.shortlist.deleteMany).toHaveBeenCalledWith({
      where: { id: 'shortlist-1', organizationId: 'organization-1' },
    });
  });
});
