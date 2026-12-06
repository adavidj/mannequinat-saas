import { ForbiddenException, HttpException } from '@nestjs/common';
import { SubscriptionPlan, SubscriptionStatus, UserRole } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { ORGANIZATION_OFFER, planByCode } from '@modelbenin/shared';

import {
  EntitlementsService,
  GRACE_PERIOD_DAYS,
} from '../src/modules/entitlements/entitlements.service';

type Counts = {
  photos?: number;
  activeCastings?: number;
  monthlyContacts?: number;
};

function createService(
  options: {
    role?: UserRole;
    pilot?: boolean;
    subscription?: {
      id: string;
      plan: SubscriptionPlan;
      status: SubscriptionStatus;
      renewAt: Date | null;
      endsAt: Date | null;
    } | null;
    counts?: Counts;
  } = {},
) {
  const user = {
    role: options.role ?? UserRole.MODELE,
    pilotBusinessGrantedAt: options.pilot ? new Date('2026-11-01T00:00:00.000Z') : null,
  };
  const counts = options.counts ?? {};
  const prisma = {
    user: { findUnique: vi.fn(async () => user) },
    subscription: { findFirst: vi.fn(async () => options.subscription ?? null) },
    photo: { count: vi.fn(async () => counts.photos ?? 0) },
    casting: { count: vi.fn(async () => counts.activeCastings ?? 0) },
    conversation: { count: vi.fn(async () => counts.monthlyContacts ?? 0) },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };

  return {
    service: new EntitlementsService(prisma as never),
    prisma,
  };
}

function activeSubscription(
  overrides: Partial<{
    plan: SubscriptionPlan;
    status: SubscriptionStatus;
    renewAt: Date | null;
    endsAt: Date | null;
  }> = {},
) {
  return {
    id: 'sub-1',
    plan: SubscriptionPlan.AGENCY_PRO,
    status: SubscriptionStatus.ACTIVE,
    renewAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    endsAt: null,
    ...overrides,
  };
}

describe('EntitlementsService', () => {
  it('applique la formule gratuite quand aucun abonnement n’est actif', async () => {
    const { service } = createService();

    const effective = await service.resolve('user-1');

    expect(effective.source).toBe('FREE');
    expect(effective.plan.code).toBe('MODEL_FREE');
    expect(effective.entitlements.maxPhotos).toBe(5);
  });

  it('accorde les droits d’un abonnement actif', async () => {
    const { service } = createService({
      subscription: activeSubscription({ plan: SubscriptionPlan.MODEL_PREMIUM }),
    });

    const effective = await service.resolve('user-1');

    expect(effective.source).toBe('SUBSCRIPTION');
    expect(effective.plan.code).toBe('MODEL_PREMIUM');
    expect(effective.entitlements.maxPhotos).toBe(30);
    expect(effective.entitlements.stats).toBe(true);
  });

  it('maintient les droits pendant la grâce d’un impayé, puis repasse au gratuit', async () => {
    const inGrace = createService({
      role: UserRole.AGENCE,
      subscription: activeSubscription({
        status: SubscriptionStatus.PAST_DUE,
        endsAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }),
    });
    const inGraceEffective = await inGrace.service.resolve('user-1');
    expect(inGraceEffective.source).toBe('SUBSCRIPTION');
    expect(inGraceEffective.entitlements.maxActiveCastings).toBe(3);

    const afterGrace = createService({
      role: UserRole.AGENCE,
      subscription: activeSubscription({
        status: SubscriptionStatus.PAST_DUE,
        endsAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      }),
    });
    const afterGraceEffective = await afterGrace.service.resolve('user-1');
    expect(afterGraceEffective.source).toBe('FREE');
    expect(afterGraceEffective.plan.code).toBe('AGENCY_DISCOVERY');
  });

  it('termine la grâce d’un abonnement ACTIVE non renouvelé', async () => {
    const expired = createService({
      subscription: activeSubscription({
        renewAt: new Date(Date.now() - (GRACE_PERIOD_DAYS + 1) * 24 * 60 * 60 * 1000),
      }),
    });

    const effective = await expired.service.resolve('user-1');

    expect(effective.source).toBe('FREE');
  });

  it('offre le plan Business aux recruteurs pilotes, jamais aux modèles', async () => {
    const pilot = createService({ role: UserRole.AGENCE, pilot: true });
    const effective = await pilot.service.resolve('user-1');
    expect(effective.source).toBe('PILOT');
    expect(effective.plan.code).toBe('AGENCY_BUSINESS');
    expect(effective.entitlements.maxActiveCastings).toBe(10);
    expect(effective.entitlements.monthlyContacts).toBe(100);

    const modelPilot = createService({ role: UserRole.MODELE, pilot: true });
    const modelEffective = await modelPilot.service.resolve('user-1');
    expect(modelEffective.source).toBe('FREE');
  });

  it('refuse une photo au-delà du quota et l’accepte en dessous', async () => {
    const full = createService({ counts: { photos: 5 } });
    await expect(full.service.assertCanUploadPhoto('user-1', 'profile-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const room = createService({ counts: { photos: 4 } });
    await expect(room.service.assertCanUploadPhoto('user-1', 'profile-1')).resolves.toBeUndefined();
  });

  it('refuse un casting actif au-delà du quota de la formule', async () => {
    const free = createService({ role: UserRole.AGENCE, counts: { activeCastings: 1 } });
    await expect(free.service.assertCanActivateCasting('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const business = createService({
      role: UserRole.AGENCE,
      pilot: true,
      counts: { activeCastings: 9 },
    });
    await expect(business.service.assertCanActivateCasting('user-1')).resolves.toBeUndefined();
  });

  it('refuse les contacts au-delà du quota mensuel de la formule', async () => {
    const free = createService({ role: UserRole.AGENCE });
    free.prisma.conversation.count.mockResolvedValueOnce(0).mockResolvedValueOnce(5);

    await expect(free.service.assertCanContact('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('applique le plafond quotidien de dix conversations à toutes les formules', async () => {
    const business = createService({ role: UserRole.AGENCE, pilot: true });
    business.prisma.conversation.count.mockResolvedValueOnce(10);

    await expect(business.service.assertCanContact('user-1')).rejects.toBeInstanceOf(HttpException);

    const free = createService({ role: UserRole.AGENCE });
    free.prisma.conversation.count.mockResolvedValueOnce(9).mockResolvedValueOnce(0);
    await expect(free.service.assertCanContact('user-1')).resolves.toBeUndefined();
  });

  it('refuse les statistiques hors formule Premium', async () => {
    const free = createService();
    await expect(free.service.assertCanViewStats('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const premium = createService({
      subscription: activeSubscription({ plan: SubscriptionPlan.MODEL_PREMIUM }),
    });
    await expect(premium.service.assertCanViewStats('user-1')).resolves.toBeUndefined();
  });

  it('réserve les filtres avancés, favoris et shortlists aux formules prévues', async () => {
    const free = createService({ role: UserRole.AGENCE });
    await expect(
      free.service.assertCanUseAdvancedFilters('user-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(free.service.assertCanManageFavorites('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(free.service.assertCanManageShortlists('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const pro = createService({
      role: UserRole.AGENCE,
      subscription: activeSubscription({ plan: SubscriptionPlan.AGENCY_PRO }),
    });
    await expect(pro.service.assertCanManageFavorites('user-1')).resolves.toBeUndefined();
    await expect(pro.service.assertCanUseAdvancedFilters('user-1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    const business = createService({ role: UserRole.AGENCE, pilot: true });
    await expect(business.service.assertCanUseAdvancedFilters('user-1')).resolves.toBeUndefined();
    await expect(business.service.assertCanManageShortlists('user-1')).resolves.toBeUndefined();
  });

  it('résume la consommation réelle pour la page abonnement', async () => {
    const { service } = createService({
      counts: { photos: 3, activeCastings: 1, monthlyContacts: 2 },
    });

    const summary = await service.summary('user-1');

    expect(summary.planCode).toBe('MODEL_FREE');
    expect(summary.usage).toEqual({ photos: 3, activeCastings: 1, monthlyContacts: 2 });
  });

  it('aligne chaque ligne du tableau des formules sur ses quotas vendus', () => {
    const free = planByCode('MODEL_FREE');
    expect(free?.prices.MONTHLY).toBe(0);
    expect(free?.entitlements.maxPhotos).toBe(5);
    expect(free?.entitlements.monthlyContacts).toBeNull();

    const premium = planByCode('MODEL_PREMIUM');
    expect(premium?.prices.MONTHLY).toBe(2000);
    expect(premium?.entitlements.maxPhotos).toBe(30);
    expect(premium?.entitlements.stats).toBe(true);

    const discovery = planByCode('AGENCY_DISCOVERY');
    expect(discovery?.prices.MONTHLY).toBe(0);
    expect(discovery?.entitlements.maxActiveCastings).toBe(1);
    expect(discovery?.entitlements.monthlyContacts).toBe(5);

    const pro = planByCode('AGENCY_PRO');
    expect(pro?.prices.MONTHLY).toBe(5000);
    expect(pro?.entitlements.maxActiveCastings).toBe(3);
    expect(pro?.entitlements.monthlyContacts).toBe(30);
    expect(pro?.entitlements.centralizedApplications).toBe(true);
    expect(pro?.entitlements.favorites).toBe(true);

    const business = planByCode('AGENCY_BUSINESS');
    expect(business?.prices.MONTHLY).toBe(12000);
    expect(business?.entitlements.maxActiveCastings).toBe(10);
    expect(business?.entitlements.monthlyContacts).toBe(100);
    expect(business?.entitlements.advancedFilters).toBe(true);
    expect(business?.entitlements.shortlists).toBe(true);
    expect(business?.entitlements.stats).toBe(true);

    expect(ORGANIZATION_OFFER.priceLabel).toBe('Sur devis');
    expect(ORGANIZATION_OFFER.features).toContain('Plusieurs utilisateurs');
  });
});
