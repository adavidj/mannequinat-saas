import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { ApplicationsService } from '../src/modules/castings/applications.service';

const DAY = 24 * 60 * 60 * 1000;

function castingRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'casting-1',
    organizationId: 'org-1',
    title: 'Défilé de mode à Cotonou',
    city: 'Cotonou',
    eventDate: new Date(Date.now() + 10 * DAY),
    applicationDeadline: new Date(Date.now() + 5 * DAY),
    status: 'PUBLIE',
    openToBeginners: true,
    organization: {
      id: 'org-1',
      name: 'Agence Exemple',
      ownerId: 'agency-1',
      verificationStatus: 'VERIFIED',
    },
    ...overrides,
  };
}

function applicationRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'application-1',
    castingId: 'casting-1',
    profileId: 'profile-1',
    coverMessage: null,
    status: 'ENVOYEE',
    consentGiven: true,
    consentText: "J'autorise cette organisation à consulter mon profil pour ce casting.",
    consentAt: new Date(),
    viewedAt: null,
    shortlistedAt: null,
    selectedAt: null,
    declinedAt: null,
    withdrawnAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    casting: {
      id: 'casting-1',
      title: 'Défilé de mode à Cotonou',
      city: 'Cotonou',
      eventDate: new Date(Date.now() + 10 * DAY),
      applicationDeadline: new Date(Date.now() + 5 * DAY),
      status: 'PUBLIE',
      organization: { id: 'org-1', name: 'Agence Exemple', ownerId: 'agency-1' },
    },
    profile: {
      id: 'profile-1',
      userId: 'model-1',
      displayName: 'Awa',
      city: 'Cotonou',
      level: 'CONFIRME',
      bio: null,
      photos: [],
    },
    ...overrides,
  };
}

function createService() {
  const prisma = {
    modelProfile: {
      findUnique: vi.fn().mockResolvedValue({ id: 'profile-1', level: 'CONFIRME' }),
    },
    casting: {
      findUnique: vi.fn().mockResolvedValue(castingRecord()),
      findFirst: vi.fn(),
    },
    application: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(applicationRecord()),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue(applicationRecord()),
      update: vi.fn().mockResolvedValue(applicationRecord({ status: 'RETENUE' })),
      updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      count: vi.fn().mockResolvedValue(0),
    },
    profileOrganizationBlock: {
      findUnique: vi.fn().mockResolvedValue(null),
    },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const organizations = {
    requireVerifiedRecruiterOrganization: vi.fn().mockResolvedValue({ id: 'org-1' }),
  };
  const storage = {
    createDownloadUrl: vi.fn().mockResolvedValue({
      url: 'https://storage.example/photo.webp',
      expiresAt: new Date(Date.now() + 300_000),
    }),
  };
  const audit = { log: vi.fn().mockResolvedValue(undefined) };
  const notifications = { notify: vi.fn().mockResolvedValue(undefined) };
  return {
    service: new ApplicationsService(
      prisma as never,
      organizations as never,
      storage as never,
      audit as never,
      notifications as never,
    ),
    prisma,
    organizations,
    storage,
    audit,
    notifications,
  };
}

describe('ApplicationsService', () => {
  it('enregistre le consentement et notifie l’organisation', async () => {
    const { service, prisma, notifications, audit } = createService();

    const result = await service.apply('model-1', 'casting-1', { consent: true }, {});

    expect(prisma.application.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'ENVOYEE',
          consentGiven: true,
          consentText:
            "J'autorise cette organisation à consulter mon profil pour ce casting, y compris les tranches d'âge et de taille calculées. Mes mensurations exactes restent chiffrées.",
        }),
      }),
    );
    expect(result.consentAt).toBeInstanceOf(Date);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'application.create' }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'APPLICATION_RECEIVED', userId: 'agency-1' }),
    );
  });

  it('interdit à un débutant de postuler à un casting fermé aux débutants', async () => {
    const { service, prisma } = createService();
    prisma.modelProfile.findUnique.mockResolvedValue({ id: 'profile-1', level: 'DEBUTANT' });
    prisma.casting.findUnique.mockResolvedValue(castingRecord({ openToBeginners: false }));

    await expect(
      service.apply('model-1', 'casting-1', { consent: true }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.application.create).not.toHaveBeenCalled();
  });

  it('refuse une candidature en double', async () => {
    const { service, prisma } = createService();
    prisma.application.findUnique.mockResolvedValue({ id: 'application-1' });

    await expect(
      service.apply('model-1', 'casting-1', { consent: true }, {}),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.application.create).not.toHaveBeenCalled();
  });

  it('refuse une candidature vers une organisation bloquée', async () => {
    const { service, prisma } = createService();
    prisma.profileOrganizationBlock.findUnique.mockResolvedValue({ id: 'block-1' });

    await expect(
      service.apply('model-1', 'casting-1', { consent: true }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.application.create).not.toHaveBeenCalled();
  });

  it('refuse un casting qui n’est plus publié', async () => {
    const { service, prisma } = createService();
    prisma.casting.findUnique.mockResolvedValue(castingRecord({ status: 'CLOS' }));

    await expect(
      service.apply('model-1', 'casting-1', { consent: true }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('empêche un recruteur de modifier la candidature d’une autre organisation (IDOR)', async () => {
    const { service, organizations, prisma } = createService();
    prisma.application.findUnique.mockResolvedValue(
      applicationRecord({ status: 'ENVOYEE', casting: { ...applicationRecord().casting, organizationId: 'org-2' } }),
    );
    organizations.requireVerifiedRecruiterOrganization.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(
      service.updateStatus('agency-1', 'application-1', { status: 'RETENUE' }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.application.update).not.toHaveBeenCalled();
  });

  it('refuse une transition de statut invalide', async () => {
    const { service, prisma } = createService();
    prisma.application.findUnique.mockResolvedValue(
      applicationRecord({ status: 'RETIREE' }),
    );

    await expect(
      service.updateStatus('agency-1', 'application-1', { status: 'RETENUE' }, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('retient une candidature et notifie le modèle', async () => {
    const { service, prisma, notifications, audit } = createService();
    prisma.application.findUnique.mockResolvedValue(applicationRecord());

    await service.updateStatus('agency-1', 'application-1', { status: 'RETENUE' }, {});

    expect(prisma.application.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'RETENUE', selectedAt: expect.any(Date) }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'application.status.retenue' }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'APPLICATION_STATUS_UPDATED', userId: 'model-1' }),
    );
  });

  it('retire une candidature et prévient l’organisation', async () => {
    const { service, prisma, notifications } = createService();
    prisma.application.findFirst.mockResolvedValue(applicationRecord());
    prisma.application.update.mockResolvedValue(applicationRecord({ status: 'RETIREE' }));

    const result = await service.withdraw('model-1', 'application-1', {});

    expect(prisma.application.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'RETIREE', withdrawnAt: expect.any(Date) }),
      }),
    );
    expect(result.status).toBe('RETIREE');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'APPLICATION_WITHDRAWN', userId: 'agency-1' }),
    );
  });

  it('ne laisse pas un modèle lire la candidature d’un autre', async () => {
    const { service, prisma } = createService();
    prisma.application.findFirst.mockResolvedValue(null);

    await expect(service.getMine('model-2', 'application-1')).rejects.toThrow(
      'Candidature introuvable.',
    );
  });
});
