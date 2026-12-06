import { ForbiddenException, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { CastingStatus, SubscriptionPlan, SubscriptionStatus, UserRole } from '@prisma/client';
import {
  type PlanAudience,
  type PlanCode,
  type PlanConfig,
  type PlanEntitlements,
  freePlanForAudience,
  planForSubscription,
} from '@modelbenin/shared';

import { PrismaService } from '../../prisma/prisma.service';

/** Période de grâce après une échéance impayée, avant retour à la formule gratuite. */
export const GRACE_PERIOD_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

export type EffectivePlanSource = 'SUBSCRIPTION' | 'PILOT' | 'FREE';

export type EffectiveSubscription = {
  id: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  renewAt: Date | null;
  endsAt: Date | null;
};

export type EffectivePlan = {
  plan: PlanConfig;
  audience: PlanAudience;
  entitlements: PlanEntitlements;
  source: EffectivePlanSource;
  subscription: EffectiveSubscription | null;
};

export type EntitlementsUsage = {
  photos: number;
  activeCastings: number;
  monthlyContacts: number;
};

export type EntitlementsSummary = {
  planCode: PlanCode;
  planName: string;
  audience: PlanAudience;
  source: EffectivePlanSource;
  entitlements: PlanEntitlements;
  usage: EntitlementsUsage;
};

function audienceForRole(role: UserRole): PlanAudience {
  return role === UserRole.MODELE ? 'MODELE' : 'AGENCE';
}

/**
 * Point unique de décision « ce compte peut-il faire X ? ».
 *
 * Les droits sont calculés à partir de la configuration partagée
 * (`@modelbenin/shared`) et de l'abonnement réellement actif. Un abonnement
 * impayé conserve ses droits pendant la période de grâce, puis le compte
 * repasse automatiquement à la formule gratuite.
 */
@Injectable()
export class EntitlementsService {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(userId: string): Promise<EffectivePlan> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, pilotBusinessGrantedAt: true },
    });
    if (!user) {
      throw new ForbiddenException('Compte introuvable.');
    }

    const audience = audienceForRole(user.role);
    const subscription = await this.prisma.subscription.findFirst({
      where: {
        userId,
        status: {
          in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE, SubscriptionStatus.CANCELED],
        },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        plan: true,
        status: true,
        renewAt: true,
        endsAt: true,
      },
    });

    if (subscription && this.grantsAccess(subscription)) {
      const plan = planForSubscription(subscription.plan);
      if (plan) {
        return {
          plan,
          audience,
          entitlements: plan.entitlements,
          source: 'SUBSCRIPTION',
          subscription,
        };
      }
    }

    if (user.role === UserRole.AGENCE && user.pilotBusinessGrantedAt) {
      const plan = planForSubscription(SubscriptionPlan.AGENCY_BUSINESS);
      if (plan) {
        return {
          plan,
          audience,
          entitlements: plan.entitlements,
          source: 'PILOT',
          subscription: null,
        };
      }
    }

    const plan = freePlanForAudience(audience);
    return {
      plan,
      audience,
      entitlements: plan.entitlements,
      source: 'FREE',
      subscription: null,
    };
  }

  async summary(userId: string): Promise<EntitlementsSummary> {
    const effective = await this.resolve(userId);
    return {
      planCode: effective.plan.code,
      planName: effective.plan.name,
      audience: effective.audience,
      source: effective.source,
      entitlements: effective.entitlements,
      usage: await this.usage(userId),
    };
  }

  async usage(userId: string): Promise<EntitlementsUsage> {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [photos, activeCastings, monthlyContacts] = await this.prisma.$transaction([
      this.prisma.photo.count({
        where: { profile: { userId } },
      }),
      this.prisma.casting.count({
        where: {
          organization: { ownerId: userId },
          status: { in: [CastingStatus.EN_VERIFICATION, CastingStatus.PUBLIE] },
        },
      }),
      this.prisma.conversation.count({
        where: {
          organization: { ownerId: userId },
          createdAt: { gte: monthStart },
        },
      }),
    ]);

    return { photos, activeCastings, monthlyContacts };
  }

  async assertCanUploadPhoto(userId: string, profileId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (entitlements.maxPhotos === null) {
      return;
    }
    const count = await this.prisma.photo.count({ where: { profileId } });
    if (count >= entitlements.maxPhotos) {
      throw new ForbiddenException(
        `Votre formule autorise ${entitlements.maxPhotos} photos. Passez à une formule supérieure pour en ajouter.`,
      );
    }
  }

  async assertCanActivateCasting(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (entitlements.maxActiveCastings === null) {
      return;
    }
    const count = await this.prisma.casting.count({
      where: {
        organization: { ownerId: userId },
        status: { in: [CastingStatus.EN_VERIFICATION, CastingStatus.PUBLIE] },
      },
    });
    if (count >= entitlements.maxActiveCastings) {
      throw new ForbiddenException(
        `Votre formule autorise ${entitlements.maxActiveCastings} casting(s) actif(s). Fermez une annonce ou passez à une formule supérieure.`,
      );
    }
  }

  async assertCanContact(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (entitlements.dailyContacts > 0) {
      const dayStart = new Date();
      dayStart.setHours(0, 0, 0, 0);
      const daily = await this.prisma.conversation.count({
        where: {
          organization: { ownerId: userId },
          createdAt: { gte: dayStart },
        },
      });
      if (daily >= entitlements.dailyContacts) {
        throw new HttpException(
          'Plafond quotidien de nouvelles conversations atteint. Réessayez demain.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    if (entitlements.monthlyContacts === null) {
      return;
    }
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthly = await this.prisma.conversation.count({
      where: {
        organization: { ownerId: userId },
        createdAt: { gte: monthStart },
      },
    });
    if (monthly >= entitlements.monthlyContacts) {
      throw new ForbiddenException(
        `Votre formule autorise ${entitlements.monthlyContacts} nouveaux contacts par mois. Passez à une formule supérieure pour continuer.`,
      );
    }
  }

  async assertCanViewStats(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (!entitlements.stats) {
      throw new ForbiddenException(
        'Les statistiques de vues sont incluses dans la formule Premium. Passez à Premium pour les consulter.',
      );
    }
  }

  async assertCanUseAdvancedFilters(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (!entitlements.advancedFilters) {
      throw new ForbiddenException(
        'Les filtres avancés (âge, taille, spécialité, disponibilité) sont inclus dans la formule Recruteur Business.',
      );
    }
  }

  async assertCanManageFavorites(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (!entitlements.favorites) {
      throw new ForbiddenException(
        'Les favoris sont inclus dans les formules Recruteur Pro et Business.',
      );
    }
  }

  async assertCanManageShortlists(userId: string): Promise<void> {
    const { entitlements } = await this.resolve(userId);
    if (!entitlements.shortlists) {
      throw new ForbiddenException(
        'Les shortlists sont incluses dans la formule Recruteur Business.',
      );
    }
  }

  /**
   * Un abonnement ACTIVE non renouvelé reste actif pendant la grâce ; un
   * abonnement PAST_DUE ou CANCELED reste actif jusqu'à `endsAt`.
   */
  private grantsAccess(subscription: EffectiveSubscription): boolean {
    const now = Date.now();
    if (subscription.status === SubscriptionStatus.ACTIVE) {
      if (!subscription.renewAt) {
        return true;
      }
      return subscription.renewAt.getTime() + GRACE_PERIOD_DAYS * DAY_MS > now;
    }
    if (
      subscription.status === SubscriptionStatus.PAST_DUE ||
      subscription.status === SubscriptionStatus.CANCELED
    ) {
      if (!subscription.endsAt) {
        return true;
      }
      return subscription.endsAt.getTime() > now;
    }
    return false;
  }
}
