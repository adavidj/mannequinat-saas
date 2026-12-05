import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Casting, CastingStatus, Prisma } from '@prisma/client';

import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { detectForbiddenCriteria, detectMoneyRequest } from './casting-policy';
import {
  AdminCastingQueryDto,
  CastingSearchQueryDto,
  CreateCastingDto,
  OrganizationCastingQueryDto,
  ReviewCastingDto,
  UpdateCastingDto,
} from './dto/casting.dto';

type AuditContext = { ipAddress?: string | null; userAgent?: string | null };

type CastingWithOrganization = Casting & {
  organization: { id: string; name: string; type: string };
};

/** Valeurs exposées au public : jamais de données internes de modération. */
export type PublicCastingView = {
  id: string;
  title: string;
  description: string;
  category: string;
  city: string;
  eventDate: Date;
  applicationDeadline: Date;
  remunerationType: string;
  remunerationDetail: string;
  openToBeginners: boolean;
  criteria: Prisma.JsonValue | null;
  status: CastingStatus;
  organization: { id: string; name: string };
  applicationCount: number;
  publishedAt: Date | null;
};

export type OwnedCastingView = PublicCastingView & {
  organizationId: string;
  requiresEnhancedReview: boolean;
  flaggedTerms: string[];
  rejectionReason: string | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CastingsService {
  private readonly logger = new Logger(CastingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly entitlements: EntitlementsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Côté modèle : consulter les annonces publiées
  // ---------------------------------------------------------------------------

  async listPublishedForModel(
    userId: string,
    filters: CastingSearchQueryDto,
  ): Promise<{ items: PublicCastingView[]; total: number; take: number; skip: number }> {
    await this.closeExpiredCastings();

    const where: Prisma.CastingWhereInput = {
      status: CastingStatus.PUBLIE,
      ...(filters.city ? { city: { contains: filters.city, mode: 'insensitive' as const } } : {}),
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.openToBeginners === undefined
        ? {}
        : { openToBeginners: filters.openToBeginners }),
      ...(filters.q ? { title: { contains: filters.q, mode: 'insensitive' as const } } : {}),
    };

    const [castings, total] = await this.prisma.$transaction([
      this.prisma.casting.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
        take: filters.take,
        skip: filters.skip,
        include: {
          organization: { select: { id: true, name: true, type: true } },
          _count: { select: { applications: true } },
        },
      }),
      this.prisma.casting.count({ where }),
    ]);

    return {
      items: castings.map((casting) => this.toPublicView(casting)),
      total,
      take: filters.take,
      skip: filters.skip,
    };
  }

  async getPublishedForModel(
    userId: string,
    castingId: string,
  ): Promise<
    PublicCastingView & {
      hasApplied: boolean;
      applicationStatus: string | null;
      canApply: boolean;
      applyBlockedReason: string | null;
    }
  > {
    await this.closeExpiredCastings();

    const casting = await this.prisma.casting.findFirst({
      where: { id: castingId, status: { in: [CastingStatus.PUBLIE, CastingStatus.CLOS] } },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });
    if (!casting) {
      throw new NotFoundException('Casting introuvable.');
    }

    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true, level: true },
    });
    const application = profile
      ? await this.prisma.application.findUnique({
          where: { castingId_profileId: { castingId, profileId: profile.id } },
          select: { status: true },
        })
      : null;

    let applyBlockedReason: string | null = null;
    if (!profile) {
      applyBlockedReason = 'Créez votre profil modèle avant de postuler.';
    } else if (application) {
      applyBlockedReason = 'Vous avez déjà postulé à ce casting.';
    } else if (casting.status !== CastingStatus.PUBLIE) {
      applyBlockedReason = 'Les candidatures sont fermées.';
    } else if (casting.applicationDeadline.getTime() <= Date.now()) {
      applyBlockedReason = 'La date limite de candidature est dépassée.';
    } else if (profile.level === 'DEBUTANT' && !casting.openToBeginners) {
      applyBlockedReason = 'Ce casting n’est pas ouvert aux débutants.';
    }

    return {
      ...this.toPublicView(casting),
      hasApplied: Boolean(application),
      applicationStatus: application?.status ?? null,
      canApply: applyBlockedReason === null,
      applyBlockedReason,
    };
  }

  // ---------------------------------------------------------------------------
  // Côté recruteur : gérer ses annonces
  // ---------------------------------------------------------------------------

  async listForOrganization(
    userId: string,
    filters: OrganizationCastingQueryDto,
  ): Promise<{ items: OwnedCastingView[]; total: number; take: number; skip: number }> {
    const organization = await this.organizations.requireVerifiedRecruiterOrganization(userId);
    const where: Prisma.CastingWhereInput = {
      organizationId: organization.id,
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [castings, total] = await this.prisma.$transaction([
      this.prisma.casting.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.take,
        skip: filters.skip,
        include: {
          organization: { select: { id: true, name: true, type: true } },
          _count: { select: { applications: true } },
        },
      }),
      this.prisma.casting.count({ where }),
    ]);
    return {
      items: castings.map((casting) => this.toOwnedView(casting)),
      total,
      take: filters.take,
      skip: filters.skip,
    };
  }

  async getForOrganization(userId: string, castingId: string): Promise<OwnedCastingView> {
    const casting = await this.getOwnedCasting(userId, castingId);
    const full = await this.prisma.casting.findUnique({
      where: { id: casting.id },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });
    if (!full) {
      throw new NotFoundException('Casting introuvable.');
    }
    return this.toOwnedView(full);
  }

  async createForOrganization(
    userId: string,
    input: CreateCastingDto,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const organization = await this.organizations.requireVerifiedRecruiterOrganization(userId);
    const detection = this.inspectCasting(input);

    const casting = await this.prisma.casting.create({
      data: {
        organizationId: organization.id,
        title: input.title,
        description: input.description,
        category: input.category,
        city: input.city,
        eventDate: input.eventDate,
        applicationDeadline: input.applicationDeadline,
        remunerationType: input.remunerationType,
        remunerationDetail: input.remunerationDetail,
        openToBeginners: input.openToBeginners,
        criteria: this.toJson(input.criteria),
        status: CastingStatus.BROUILLON,
        requiresEnhancedReview: detection.requiresEnhancedReview,
        flaggedTerms: detection.flaggedTerms,
      },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'casting.create',
      entityType: 'casting',
      entityId: casting.id,
      metadata: {
        organizationId: organization.id,
        enhancedReview: detection.requiresEnhancedReview,
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return this.toOwnedView(casting);
  }

  async updateForOrganization(
    userId: string,
    castingId: string,
    input: UpdateCastingDto,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const existing = await this.getOwnedCasting(userId, castingId);
    if (existing.status !== CastingStatus.BROUILLON && existing.status !== CastingStatus.REFUSE) {
      throw new ForbiddenException(
        'Seule une annonce en brouillon ou refusée peut être modifiée. Créez une nouvelle annonce ou fermez celle-ci.',
      );
    }

    const eventDate = input.eventDate ?? existing.eventDate;
    const applicationDeadline = input.applicationDeadline ?? existing.applicationDeadline;
    this.assertValidDates(applicationDeadline, eventDate);

    const merged = {
      title: input.title ?? existing.title,
      description: input.description ?? existing.description,
      category: input.category ?? existing.category,
      city: input.city ?? existing.city,
      eventDate,
      applicationDeadline,
      remunerationType: input.remunerationType ?? existing.remunerationType,
      remunerationDetail: input.remunerationDetail ?? existing.remunerationDetail,
      openToBeginners: input.openToBeginners ?? existing.openToBeginners,
      criteria: input.criteria === undefined ? existing.criteria : input.criteria,
    };
    const detection = this.inspectCasting(merged);

    const casting = await this.prisma.casting.update({
      where: { id: existing.id },
      data: {
        ...merged,
        criteria: this.toJson(merged.criteria),
        requiresEnhancedReview: detection.requiresEnhancedReview,
        flaggedTerms: detection.flaggedTerms,
      },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'casting.update',
      entityType: 'casting',
      entityId: casting.id,
      metadata: { enhancedReview: detection.requiresEnhancedReview },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return this.toOwnedView(casting);
  }

  async submitForReview(
    userId: string,
    castingId: string,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const existing = await this.getOwnedCasting(userId, castingId);
    if (existing.status !== CastingStatus.BROUILLON && existing.status !== CastingStatus.REFUSE) {
      throw new ForbiddenException('Cette annonce a déjà été soumise ou publiée.');
    }
    await this.entitlements.assertCanActivateCasting(userId);
    this.assertValidDates(existing.applicationDeadline, existing.eventDate);

    const detection = this.inspectCasting(existing);
    const casting = await this.prisma.casting.update({
      where: { id: existing.id },
      data: {
        status: CastingStatus.EN_VERIFICATION,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        requiresEnhancedReview: detection.requiresEnhancedReview,
        flaggedTerms: detection.flaggedTerms,
      },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'casting.submit',
      entityType: 'casting',
      entityId: casting.id,
      metadata: { enhancedReview: detection.requiresEnhancedReview },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return this.toOwnedView(casting);
  }

  async closeOwnCasting(
    userId: string,
    castingId: string,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const existing = await this.getOwnedCasting(userId, castingId);
    if (existing.status !== CastingStatus.PUBLIE) {
      throw new ForbiddenException('Seule une annonce publiée peut être fermée.');
    }
    return this.closeCasting(existing, userId, context);
  }

  // ---------------------------------------------------------------------------
  // Côté administration : modération des annonces
  // ---------------------------------------------------------------------------

  async listForAdmin(
    adminId: string,
    filters: AdminCastingQueryDto,
    context: AuditContext,
  ): Promise<{ items: OwnedCastingView[]; total: number; take: number; skip: number }> {
    const where: Prisma.CastingWhereInput = {
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [castings, total] = await this.prisma.$transaction([
      this.prisma.casting.findMany({
        where,
        // Les annonces signalées pour demande d'argent passent en premier.
        orderBy: [{ requiresEnhancedReview: 'desc' }, { submittedAt: 'asc' }],
        take: filters.take,
        skip: filters.skip,
        include: {
          organization: { select: { id: true, name: true, type: true } },
          _count: { select: { applications: true } },
        },
      }),
      this.prisma.casting.count({ where }),
    ]);

    await this.audit.log({
      actorId: adminId,
      action: 'casting.review.queue.viewed',
      entityType: 'casting',
      entityId: 'queue',
      metadata: { count: castings.length, status: filters.status ?? null },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      items: castings.map((casting) => this.toOwnedView(casting)),
      total,
      take: filters.take,
      skip: filters.skip,
    };
  }

  async reviewByAdmin(
    adminId: string,
    castingId: string,
    input: ReviewCastingDto,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const existing = await this.prisma.casting.findUnique({
      where: { id: castingId },
      include: { organization: { select: { id: true, name: true, type: true, ownerId: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Casting introuvable.');
    }
    if (existing.status !== CastingStatus.EN_VERIFICATION) {
      throw new ForbiddenException('Seule une annonce en vérification peut être modérée.');
    }

    const published = input.decision === 'PUBLIE';
    const casting = await this.prisma.casting.update({
      where: { id: existing.id },
      data: published
        ? {
            status: CastingStatus.PUBLIE,
            publishedAt: new Date(),
            reviewedAt: new Date(),
            rejectionReason: null,
          }
        : {
            status: CastingStatus.REFUSE,
            reviewedAt: new Date(),
            rejectionReason: input.rejectionReason ?? null,
          },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });

    await this.audit.log({
      actorId: adminId,
      action: published ? 'casting.publish' : 'casting.reject',
      entityType: 'casting',
      entityId: casting.id,
      metadata: { rejectionReason: input.rejectionReason ?? null },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    await this.notifications.notify({
      userId: existing.organization.ownerId,
      type: published ? 'CASTING_APPROVED' : 'CASTING_REJECTED',
      title: published ? 'Casting publié' : 'Casting refusé',
      body: published
        ? `Votre annonce « ${casting.title} » est publiée. Les candidatures sont ouvertes.`
        : `Votre annonce « ${casting.title} » a été refusée. Motif : ${input.rejectionReason ?? 'non précisé'}.`,
      link: `/dashboard/mes-castings/${casting.id}`,
    });

    return this.toOwnedView(casting);
  }

  // ---------------------------------------------------------------------------
  // Fermeture automatique
  // ---------------------------------------------------------------------------

  /**
   * Ferme les annonces dont la date limite est dépassée. Appelée à chaque
   * consultation des annonces : aucune tâche planifiée n'est nécessaire pour
   * que l'état affiché soit toujours correct.
   */
  async closeExpiredCastings(): Promise<number> {
    const now = new Date();
    const expired = await this.prisma.casting.findMany({
      where: { status: CastingStatus.PUBLIE, applicationDeadline: { lt: now } },
      select: {
        id: true,
        title: true,
        organization: { select: { ownerId: true } },
      },
      take: 200,
    });
    if (expired.length === 0) {
      return 0;
    }

    const result = await this.prisma.casting.updateMany({
      where: { id: { in: expired.map((casting) => casting.id) } },
      data: { status: CastingStatus.CLOS, closedAt: now },
    });

    await Promise.allSettled(
      expired.map(async (casting) => {
        await this.audit.log({
          actorId: null,
          action: 'casting.auto_close',
          entityType: 'casting',
          entityId: casting.id,
          metadata: { reason: 'applicationDeadline' },
        });
        await this.notifications.notify({
          userId: casting.organization.ownerId,
          type: 'CASTING_CLOSED',
          title: 'Casting clôturé automatiquement',
          body: `Votre annonce « ${casting.title} » a atteint sa date limite et est maintenant fermée.`,
          link: `/dashboard/mes-castings/${casting.id}`,
        });
      }),
    );

    this.logger.log(`${result.count} casting(s) fermé(s) automatiquement.`);
    return result.count;
  }

  // ---------------------------------------------------------------------------
  // Aides internes
  // ---------------------------------------------------------------------------

  private async getOwnedCasting(userId: string, castingId: string): Promise<Casting> {
    const casting = await this.prisma.casting.findUnique({ where: { id: castingId } });
    if (!casting) {
      throw new NotFoundException('Casting introuvable.');
    }
    // Lève une exception si le compte n'est pas propriétaire d'une organisation
    // vérifiée : aucune annonce d'un autre recruteur ne peut être manipulée.
    await this.organizations.requireVerifiedRecruiterOrganization(userId, casting.organizationId);
    return casting;
  }

  private async closeCasting(
    casting: Casting,
    userId: string,
    context: AuditContext,
  ): Promise<OwnedCastingView> {
    const updated = await this.prisma.casting.update({
      where: { id: casting.id },
      data: { status: CastingStatus.CLOS, closedAt: new Date() },
      include: {
        organization: { select: { id: true, name: true, type: true } },
        _count: { select: { applications: true } },
      },
    });
    await this.audit.log({
      actorId: userId,
      action: 'casting.close',
      entityType: 'casting',
      entityId: updated.id,
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });
    return this.toOwnedView(updated);
  }

  private inspectCasting(input: {
    title: string;
    description: string;
    remunerationDetail: string;
    criteria?: unknown;
  }): { requiresEnhancedReview: boolean; flaggedTerms: string[] } {
    const freeText = [input.title, input.description, input.remunerationDetail]
      .concat(
        input.criteria && typeof input.criteria === 'object'
          ? Object.values(input.criteria as Record<string, unknown>).map(String)
          : [],
      )
      .join('\n');

    const forbidden = detectForbiddenCriteria(freeText);
    if (forbidden.matched.length > 0) {
      throw new BadRequestException(
        `Critère interdit dans l’annonce : ${forbidden.matched.join(', ')}. Les critères fondés sur l’origine, la religion, l’orientation sexuelle ou l’état de santé sont interdits.`,
      );
    }

    const money = detectMoneyRequest(freeText);
    return {
      requiresEnhancedReview: money.matched.length > 0,
      flaggedTerms: money.matched,
    };
  }

  private assertValidDates(applicationDeadline: Date, eventDate: Date): void {
    if (applicationDeadline.getTime() <= Date.now()) {
      throw new BadRequestException('La date limite de candidature doit être dans le futur.');
    }
    if (applicationDeadline.getTime() >= eventDate.getTime()) {
      throw new BadRequestException(
        'La date limite de candidature doit précéder la date de prestation.',
      );
    }
  }

  private toJson(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
    if (value === undefined) {
      return undefined;
    }
    if (value === null) {
      return Prisma.JsonNull;
    }
    return value as Prisma.InputJsonValue;
  }

  private toPublicView(
    casting: CastingWithOrganization & { _count?: { applications: number } },
  ): PublicCastingView {
    return {
      id: casting.id,
      title: casting.title,
      description: casting.description,
      category: casting.category,
      city: casting.city,
      eventDate: casting.eventDate,
      applicationDeadline: casting.applicationDeadline,
      remunerationType: casting.remunerationType,
      remunerationDetail: casting.remunerationDetail,
      openToBeginners: casting.openToBeginners,
      criteria: casting.criteria,
      status: casting.status,
      organization: { id: casting.organization.id, name: casting.organization.name },
      applicationCount: casting._count?.applications ?? 0,
      publishedAt: casting.publishedAt,
    };
  }

  private toOwnedView(
    casting: CastingWithOrganization & { _count?: { applications: number } },
  ): OwnedCastingView {
    return {
      ...this.toPublicView(casting),
      organizationId: casting.organizationId,
      requiresEnhancedReview: casting.requiresEnhancedReview,
      flaggedTerms: casting.flaggedTerms,
      rejectionReason: casting.rejectionReason,
      submittedAt: casting.submittedAt,
      reviewedAt: casting.reviewedAt,
      closedAt: casting.closedAt,
      createdAt: casting.createdAt,
      updatedAt: casting.updatedAt,
    };
  }
}
