import { ForbiddenException } from '@nestjs/common';
import { PhotoKind, ProfileLevel, ProfileVisibility } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { DiscoveryService } from '../src/modules/discovery/discovery.service';

function createService() {
  const profile = {
    id: 'profile-1',
    displayName: 'Awa',
    city: 'Cotonou',
    level: ProfileLevel.DEBUTANT,
    bio: 'Portfolio débutant',
    ageBand: '21-25',
    heightBand: '175-179',
    specialties: ['DEFILE'],
    availability: 'IMMEDIATE',
    externalLinks: null,
    photos: [
      {
        id: 'photo-1',
        kind: PhotoKind.PORTRAIT,
        storageKey: 'profiles/profile-1/photos/photo-1.webp',
      },
    ],
  };
  const prisma = {
    modelProfile: {
      findMany: vi.fn().mockResolvedValue([profile]),
      count: vi.fn().mockResolvedValue(1),
    },
    profileFavorite: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const organizations = {
    requireVerifiedRecruiterOrganization: vi.fn().mockResolvedValue({ id: 'organization-1' }),
  };
  const storage = {
    createDownloadUrl: vi.fn().mockResolvedValue({
      url: 'https://storage.example.test/signed',
      expiresAt: new Date('2026-10-27T00:05:00.000Z'),
    }),
  };
  const entitlements = {
    resolve: vi.fn().mockResolvedValue({
      entitlements: { advancedFilters: true, favorites: true },
    }),
  };
  return {
    service: new DiscoveryService(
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

describe('DiscoveryService', () => {
  it('requires a verified organization before returning model profiles', async () => {
    const { service, organizations, prisma } = createService();
    organizations.requireVerifiedRecruiterOrganization.mockRejectedValue(
      new ForbiddenException('Organisation non vérifiée.'),
    );

    await expect(service.searchForVerifiedOrganization('agency-1', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.modelProfile.findMany).not.toHaveBeenCalled();
  });

  it('returns only safe profile fields and signed URLs for approved consented photos', async () => {
    const { service, prisma, storage } = createService();

    const result = await service.searchForVerifiedOrganization('agency-1', {
      city: 'Cotonou',
      take: 20,
      skip: 0,
    });

    expect(prisma.modelProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          visibility: { in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC] },
          city: { contains: 'Cotonou', mode: 'insensitive' },
        }),
        select: expect.not.objectContaining({ birthDateEncrypted: expect.anything() }),
      }),
    );
    expect(storage.createDownloadUrl).toHaveBeenCalledWith(
      'profiles/profile-1/photos/photo-1.webp',
    );
    expect(result.items[0]).not.toHaveProperty('birthDate');
    expect(result.items[0]).not.toHaveProperty('heightCm');
    expect(result.items[0]?.heightBand).toBe('175-179');
    expect(result.items[0]?.photos[0]?.url).toBe('https://storage.example.test/signed');
    expect(result.total).toBe(1);
  });

  it('filtre par tranches sans sélectionner les valeurs exactes', async () => {
    const { service, prisma } = createService();

    await service.searchForVerifiedOrganization('agency-1', {
      ageBand: '21-25',
      heightBand: '175-179',
      specialty: 'DEFILE',
      availability: 'IMMEDIATE',
      take: 20,
      skip: 0,
    });

    const call = prisma.modelProfile.findMany.mock.calls[0]?.[0] as {
      where: Record<string, unknown>;
      select: Record<string, unknown>;
    };
    expect(call.where).toMatchObject({
      ageBand: '21-25',
      heightBand: '175-179',
      specialties: { has: 'DEFILE' },
      availability: 'IMMEDIATE',
    });
    expect(call.select).not.toHaveProperty('heightCmEncrypted');
    expect(call.select).not.toHaveProperty('birthDateEncrypted');
  });

  it('refuse les filtres avancés hors formule Business', async () => {
    const { service, prisma, entitlements } = createService();
    entitlements.resolve.mockResolvedValue({
      entitlements: { advancedFilters: false, favorites: false },
    });

    await expect(
      service.searchForVerifiedOrganization('agency-1', { ageBand: '21-25' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.modelProfile.findMany).not.toHaveBeenCalled();
  });

  it('marque les profils favoris de l’organisation', async () => {
    const { service, prisma } = createService();
    prisma.profileFavorite.findMany.mockResolvedValue([{ profileId: 'profile-1' }]);

    const result = await service.searchForVerifiedOrganization('agency-1', { take: 20, skip: 0 });

    expect(prisma.profileFavorite.findMany).toHaveBeenCalledWith({
      where: {
        organizationId: 'organization-1',
        profileId: { in: ['profile-1'] },
      },
      select: { profileId: true },
    });
    expect(result.items[0]?.favorite).toBe(true);
  });

  it('hides profiles blocked by the model from the requesting organization', async () => {
    const { service, prisma } = createService();

    await service.searchForVerifiedOrganization('agency-1', { take: 20, skip: 0 });

    expect(prisma.modelProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          NOT: { organizationBlocks: { some: { organizationId: 'organization-1' } } },
        }),
      }),
    );
    expect(prisma.modelProfile.count).toHaveBeenCalled();
  });

  it('passes the selected organization to the access check', async () => {
    const { service, organizations } = createService();

    await service.searchForVerifiedOrganization('agency-1', {
      organizationId: 'organization-2',
      take: 20,
      skip: 0,
    });

    expect(organizations.requireVerifiedRecruiterOrganization).toHaveBeenCalledWith(
      'agency-1',
      'organization-2',
    );
  });
});
