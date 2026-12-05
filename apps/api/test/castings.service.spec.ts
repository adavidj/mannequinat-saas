import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import { CastingsService } from '../src/modules/castings/castings.service';

const DAY = 24 * 60 * 60 * 1000;

function futureDate(days: number): Date {
  return new Date(Date.now() + days * DAY);
}

function castingRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'casting-1',
    organizationId: 'org-1',
    title: 'Défilé de mode à Cotonou',
    description: 'Un défilé qui met en avant de jeunes créateurs béninois.',
    category: 'DEFILE',
    city: 'Cotonou',
    eventDate: futureDate(10),
    applicationDeadline: futureDate(5),
    remunerationType: 'REMUNEREE',
    remunerationDetail: 'Cachet de 25 000 FCFA',
    openToBeginners: true,
    criteria: null,
    status: 'BROUILLON',
    requiresEnhancedReview: false,
    flaggedTerms: [],
    rejectionReason: null,
    submittedAt: null,
    reviewedAt: null,
    publishedAt: null,
    closedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    organization: { id: 'org-1', name: 'Agence Exemple', type: 'AGENCY' },
    _count: { applications: 0 },
    ...overrides,
  };
}

function createService() {
  const prisma = {
    casting: {
      create: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockResolvedValue(castingRecord()),
      findFirst: vi.fn().mockResolvedValue(castingRecord()),
      findMany: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
    },
    $transaction: vi.fn((operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  const organizations = {
    requireVerifiedRecruiterOrganization: vi.fn().mockResolvedValue({ id: 'org-1' }),
  };
  const audit = { log: vi.fn().mockResolvedValue(undefined) };
  const notifications = { notify: vi.fn().mockResolvedValue(undefined) };
  const entitlements = { assertCanActivateCasting: vi.fn().mockResolvedValue(undefined) };
  return {
    service: new CastingsService(
      prisma as never,
      organizations as never,
      audit as never,
      notifications as never,
      entitlements as never,
    ),
    prisma,
    organizations,
    audit,
    notifications,
    entitlements,
  };
}

function input(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Défilé de mode à Cotonou',
    description: 'Un défilé qui met en avant de jeunes créateurs béninois et leurs collections.',
    category: 'DEFILE' as const,
    city: 'Cotonou',
    eventDate: futureDate(10),
    applicationDeadline: futureDate(5),
    remunerationType: 'REMUNEREE' as const,
    remunerationDetail: 'Cachet de 25 000 FCFA',
    openToBeginners: true,
    ...overrides,
  };
}

describe('CastingsService', () => {
  it('crée un brouillon et signale une demande d’argent', async () => {
    const { service, prisma } = createService();
    prisma.casting.create.mockResolvedValue(
      castingRecord({ requiresEnhancedReview: true, flaggedTerms: ['caution'] }),
    );

    const result = await service.createForOrganization(
      'agency-1',
      input({
        description: 'Une caution de 10 000 FCFA est demandée avant de participer au défilé.',
      }),
      {},
    );

    expect(prisma.casting.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'BROUILLON',
          requiresEnhancedReview: true,
          flaggedTerms: ['caution'],
        }),
      }),
    );
    expect(result.requiresEnhancedReview).toBe(true);
  });

  it('refuse une annonce contenant un critère discriminatoire', async () => {
    const { service, prisma } = createService();

    await expect(
      service.createForOrganization(
        'agency-1',
        input({ description: 'Nous recherchons uniquement des profils de religion catholique.' }),
        {},
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.casting.create).not.toHaveBeenCalled();
  });

  it('interdit de modifier une annonce déjà publiée', async () => {
    const { service, prisma } = createService();
    prisma.casting.findUnique.mockResolvedValue(castingRecord({ status: 'PUBLIE' }));

    await expect(
      service.updateForOrganization('agency-1', 'casting-1', { title: 'Nouveau titre' }, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.casting.update).not.toHaveBeenCalled();
  });

  it('soumet un brouillon à vérification', async () => {
    const { service, prisma, audit } = createService();
    prisma.casting.update.mockResolvedValue(castingRecord({ status: 'EN_VERIFICATION' }));

    const result = await service.submitForReview('agency-1', 'casting-1', {});

    expect(prisma.casting.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'EN_VERIFICATION' }),
      }),
    );
    expect(audit.log).toHaveBeenCalledWith(expect.objectContaining({ action: 'casting.submit' }));
    expect(result.status).toBe('EN_VERIFICATION');
  });

  it('publie une annonce modérée et notifie le recruteur', async () => {
    const { service, prisma, notifications } = createService();
    prisma.casting.findUnique.mockResolvedValue(
      castingRecord({
        status: 'EN_VERIFICATION',
        organization: { id: 'org-1', name: 'Agence Exemple', type: 'AGENCY', ownerId: 'agency-1' },
      }),
    );
    prisma.casting.update.mockResolvedValue(castingRecord({ status: 'PUBLIE' }));

    const result = await service.reviewByAdmin('admin-1', 'casting-1', { decision: 'PUBLIE' }, {});

    expect(result.status).toBe('PUBLIE');
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'CASTING_APPROVED', userId: 'agency-1' }),
    );
  });

  it('ferme automatiquement les annonces échues', async () => {
    const { service, prisma, notifications } = createService();
    prisma.casting.findMany.mockResolvedValue([
      {
        id: 'casting-1',
        title: 'Défilé',
        organization: { ownerId: 'agency-1' },
      },
    ]);

    const count = await service.closeExpiredCastings();

    expect(count).toBe(1);
    expect(prisma.casting.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'CLOS' }) }),
    );
    expect(notifications.notify).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'CASTING_CLOSED' }),
    );
  });

  it('n’expose que les annonces publiées au modèle', async () => {
    const { service, prisma } = createService();

    await service.listPublishedForModel('model-1', { take: 20, skip: 0 });

    expect(prisma.casting.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: 'PUBLIE' }),
      }),
    );
  });
});
