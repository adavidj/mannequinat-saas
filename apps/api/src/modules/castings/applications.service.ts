import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Application,
  ApplicationStatus,
  CastingStatus,
  ModerationStatus,
  Prisma,
  ProfileLevel,
  ProfileVisibility,
  VerificationStatus,
} from '@prisma/client';

import { AuditService } from '../../audit/audit.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrganizationsService } from '../organizations/organizations.service';
import {
  APPLICATION_CONSENT_TEXT,
  ApplyToCastingDto,
  CastingApplicationsQueryDto,
  MyApplicationsQueryDto,
  UpdateApplicationStatusDto,
} from './dto/application.dto';

type AuditContext = { ipAddress?: string | null; userAgent?: string | null };

export type OwnedApplicationView = {
  id: string;
  status: ApplicationStatus;
  coverMessage: string | null;
  consentText: string;
  consentAt: Date;
  viewedAt: Date | null;
  shortlistedAt: Date | null;
  selectedAt: Date | null;
  declinedAt: Date | null;
  withdrawnAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  casting: {
    id: string;
    title: string;
    city: string;
    eventDate: Date;
    applicationDeadline: Date;
    status: CastingStatus;
    organization: { id: string; name: string };
  };
};

export type RecruiterApplicationView = Omit<OwnedApplicationView, 'casting'> & {
  casting: OwnedApplicationView['casting'];
  profile: {
    id: string;
    displayName: string;
    city: string;
    level: ProfileLevel;
    bio: string | null;
    photos: Array<{ id: string; kind: string; url: string; urlExpiresAt: Date }>;
  };
};

/** Transitions autorisées du côté recruteur. */
const ALLOWED_PREVIOUS: Record<
  Exclude<ApplicationStatus, 'ENVOYEE' | 'RETIREE'>,
  ApplicationStatus[]
> = {
  VUE: [ApplicationStatus.ENVOYEE],
  PRESELECTIONNEE: [ApplicationStatus.ENVOYEE, ApplicationStatus.VUE],
  RETENUE: [
    ApplicationStatus.ENVOYEE,
    ApplicationStatus.VUE,
    ApplicationStatus.PRESELECTIONNEE,
  ],
  DECLINEE: [
    ApplicationStatus.ENVOYEE,
    ApplicationStatus.VUE,
    ApplicationStatus.PRESELECTIONNEE,
    ApplicationStatus.RETENUE,
  ],
};

const STATUS_NOTIFICATION: Record<
  string,
  { title: string; body: (castingTitle: string) => string }
> = {
  VUE: {
    title: 'Candidature consultée',
    body: (casting) => `Votre candidature pour « ${casting} » a été consultée par le recruteur.`,
  },
  PRESELECTIONNEE: {
    title: 'Candidature présélectionnée',
    body: (casting) =>
      `Bonne nouvelle : vous êtes présélectionné(e) pour « ${casting} ». Le recruteur peut vous contacter.`,
  },
  RETENUE: {
    title: 'Candidature retenue',
    body: (casting) => `Félicitations : votre candidature pour « ${casting} » est retenue.`,
  },
  DECLINEE: {
    title: 'Candidature non retenue',
    body: (casting) =>
      `Votre candidature pour « ${casting} » n’a pas été retenue cette fois. D’autres castings sont ouverts.`,
  },
};

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
    private readonly storage: ObjectStorageService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // ---------------------------------------------------------------------------
  // Côté modèle
  // ---------------------------------------------------------------------------

  async apply(
    userId: string,
    castingId: string,
    input: ApplyToCastingDto,
    context: AuditContext,
  ): Promise<OwnedApplicationView> {
    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true, level: true },
    });
    if (!profile) {
      throw new NotFoundException('Créez votre profil modèle avant de postuler.');
    }

    const casting = await this.prisma.casting.findUnique({
      where: { id: castingId },
      include: {
        organization: { select: { id: true, name: true, ownerId: true, verificationStatus: true } },
      },
    });
    if (!casting) {
      throw new NotFoundException('Casting introuvable.');
    }
    if (casting.status !== CastingStatus.PUBLIE) {
      throw new ForbiddenException('Ce casting n’accepte plus de candidatures.');
    }
    if (casting.applicationDeadline.getTime() <= Date.now()) {
      throw new ForbiddenException('La date limite de candidature est dépassée.');
    }
    if (casting.organization.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException('Seules les organisations vérifiées peuvent recevoir des candidatures.');
    }
    if (profile.level === ProfileLevel.DEBUTANT && !casting.openToBeginners) {
      throw new ForbiddenException('Ce casting n’est pas ouvert aux débutants.');
    }

    const blocked = await this.prisma.profileOrganizationBlock.findUnique({
      where: {
        profileId_organizationId: {
          profileId: profile.id,
          organizationId: casting.organizationId,
        },
      },
      select: { id: true },
    });
    if (blocked) {
      throw new ForbiddenException('Vous avez bloqué cette organisation.');
    }

    const existing = await this.prisma.application.findUnique({
      where: { castingId_profileId: { castingId, profileId: profile.id } },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Vous avez déjà postulé à ce casting.');
    }

    const application = await this.prisma.application.create({
      data: {
        castingId,
        profileId: profile.id,
        coverMessage: input.coverMessage ?? null,
        status: ApplicationStatus.ENVOYEE,
        consentGiven: true,
        consentText: APPLICATION_CONSENT_TEXT,
        consentAt: new Date(),
      },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organization: { select: { id: true, name: true } },
          },
        },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'application.create',
      entityType: 'application',
      entityId: application.id,
      metadata: {
        castingId,
        organizationId: casting.organizationId,
        profileId: profile.id,
        consentAt: application.consentAt.toISOString(),
      },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    await this.notifications.notify({
      userId: casting.organization.ownerId,
      type: 'APPLICATION_RECEIVED',
      title: 'Nouvelle candidature',
      body: `Une candidature a été déposée pour votre casting « ${casting.title} ».`,
      link: `/dashboard/mes-castings/${casting.id}`,
    });

    return this.toOwnedView(application);
  }

  async listMine(
    userId: string,
    filters: MyApplicationsQueryDto,
  ): Promise<{ items: OwnedApplicationView[]; total: number; take: number; skip: number }> {
    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      return { items: [], total: 0, take: filters.take, skip: filters.skip };
    }

    const where: Prisma.ApplicationWhereInput = {
      profileId: profile.id,
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [applications, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.take,
        skip: filters.skip,
        include: {
          casting: {
            select: {
              id: true,
              title: true,
              city: true,
              eventDate: true,
              applicationDeadline: true,
              status: true,
              organization: { select: { id: true, name: true } },
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
    ]);

    return {
      items: applications.map((application) => this.toOwnedView(application)),
      total,
      take: filters.take,
      skip: filters.skip,
    };
  }

  async getMine(userId: string, applicationId: string): Promise<OwnedApplicationView> {
    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Candidature introuvable.');
    }
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, profileId: profile.id },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organization: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!application) {
      throw new NotFoundException('Candidature introuvable.');
    }
    return this.toOwnedView(application);
  }

  async withdraw(
    userId: string,
    applicationId: string,
    context: AuditContext,
  ): Promise<OwnedApplicationView> {
    const profile = await this.prisma.modelProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!profile) {
      throw new NotFoundException('Candidature introuvable.');
    }
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, profileId: profile.id },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organization: { select: { id: true, name: true, ownerId: true } },
          },
        },
      },
    });
    if (!application) {
      throw new NotFoundException('Candidature introuvable.');
    }
    if (
      application.status === ApplicationStatus.RETIREE ||
      application.status === ApplicationStatus.DECLINEE
    ) {
      throw new ForbiddenException('Cette candidature ne peut plus être retirée.');
    }

    const updated = await this.prisma.application.update({
      where: { id: application.id },
      data: { status: ApplicationStatus.RETIREE, withdrawnAt: new Date() },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organization: { select: { id: true, name: true } },
          },
        },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: 'application.withdraw',
      entityType: 'application',
      entityId: application.id,
      metadata: { castingId: application.castingId },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    await this.notifications.notify({
      userId: application.casting.organization.ownerId,
      type: 'APPLICATION_WITHDRAWN',
      title: 'Candidature retirée',
      body: `Une candidature a été retirée pour votre casting « ${application.casting.title} ».`,
      link: `/dashboard/mes-castings/${application.castingId}`,
    });

    return this.toOwnedView(updated);
  }

  // ---------------------------------------------------------------------------
  // Côté recruteur
  // ---------------------------------------------------------------------------

  async listForCasting(
    userId: string,
    castingId: string,
    filters: CastingApplicationsQueryDto,
    context: AuditContext,
  ): Promise<{ items: RecruiterApplicationView[]; total: number; take: number; skip: number }> {
    const casting = await this.requireOwnedCasting(userId, castingId);

    // Le recruteur qui ouvre la liste a consulté les candidatures : les
    // candidatures encore « envoyées » passent en « vues » (accusé de lecture).
    await this.prisma.application.updateMany({
      where: { castingId, status: ApplicationStatus.ENVOYEE },
      data: { status: ApplicationStatus.VUE, viewedAt: new Date() },
    });

    const where: Prisma.ApplicationWhereInput = {
      castingId,
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [applications, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.take,
        skip: filters.skip,
        include: {
          casting: {
            select: {
              id: true,
              title: true,
              city: true,
              eventDate: true,
              applicationDeadline: true,
              status: true,
              organization: { select: { id: true, name: true } },
            },
          },
          profile: {
            select: {
              id: true,
              displayName: true,
              city: true,
              level: true,
              bio: true,
              photos: {
                where: {
                  moderationStatus: ModerationStatus.APPROVED,
                  visibilityConsent: {
                    in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC],
                  },
                },
                orderBy: { createdAt: 'desc' },
                select: { id: true, kind: true, storageKey: true },
              },
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
    ]);

    await this.audit.log({
      actorId: userId,
      action: 'casting.applications.viewed',
      entityType: 'casting',
      entityId: casting.id,
      metadata: { count: applications.length },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    const items = await Promise.all(
      applications.map(async (application) => ({
        ...this.toOwnedView(application),
        profile: {
          id: application.profile.id,
          displayName: application.profile.displayName,
          city: application.profile.city,
          level: application.profile.level,
          bio: application.profile.bio,
          photos: await Promise.all(
            application.profile.photos.map(async (photo) => {
              const signed = await this.storage.createDownloadUrl(photo.storageKey);
              return {
                id: photo.id,
                kind: photo.kind,
                url: signed.url,
                urlExpiresAt: signed.expiresAt,
              };
            }),
          ),
        },
      })),
    );

    return { items, total, take: filters.take, skip: filters.skip };
  }

  async updateStatus(
    userId: string,
    applicationId: string,
    input: UpdateApplicationStatusDto,
    context: AuditContext,
  ): Promise<RecruiterApplicationView> {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organizationId: true,
            organization: { select: { id: true, name: true } },
          },
        },
        profile: {
          select: {
            id: true,
            userId: true,
            displayName: true,
            city: true,
            level: true,
            bio: true,
            photos: {
              where: {
                moderationStatus: ModerationStatus.APPROVED,
                visibilityConsent: {
                  in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC],
                },
              },
              orderBy: { createdAt: 'desc' },
              select: { id: true, kind: true, storageKey: true },
            },
          },
        },
      },
    });
    if (!application) {
      throw new NotFoundException('Candidature introuvable.');
    }
    await this.organizations.requireVerifiedRecruiterOrganization(
      userId,
      application.casting.organizationId,
    );

    const target = input.status;
    const previous = application.status;
    const allowed = ALLOWED_PREVIOUS[target];
    const alreadyInTarget = previous === target;
    if (!alreadyInTarget && !allowed.includes(previous)) {
      throw new BadRequestException(
        `Transition impossible de ${previous} vers ${target}.`,
      );
    }

    if (alreadyInTarget) {
      return this.withSignedPhotos(application);
    }

    const now = new Date();
    const timestamps: Prisma.ApplicationUpdateInput = {};
    if (target === 'VUE') timestamps.viewedAt = now;
    if (target === 'PRESELECTIONNEE') timestamps.shortlistedAt = now;
    if (target === 'RETENUE') timestamps.selectedAt = now;
    if (target === 'DECLINEE') timestamps.declinedAt = now;

    const updated = await this.prisma.application.update({
      where: { id: application.id },
      data: { status: target, ...timestamps },
      include: {
        casting: {
          select: {
            id: true,
            title: true,
            city: true,
            eventDate: true,
            applicationDeadline: true,
            status: true,
            organizationId: true,
            organization: { select: { id: true, name: true } },
          },
        },
        profile: {
          select: {
            id: true,
            userId: true,
            displayName: true,
            city: true,
            level: true,
            bio: true,
            photos: {
              where: {
                moderationStatus: ModerationStatus.APPROVED,
                visibilityConsent: {
                  in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC],
                },
              },
              orderBy: { createdAt: 'desc' },
              select: { id: true, kind: true, storageKey: true },
            },
          },
        },
      },
    });

    await this.audit.log({
      actorId: userId,
      action: `application.status.${target.toLowerCase()}`,
      entityType: 'application',
      entityId: updated.id,
      metadata: { previousStatus: previous, castingId: updated.castingId },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    const template = STATUS_NOTIFICATION[target];
    if (template) {
      await this.notifications.notify({
        userId: updated.profile.userId,
        type: 'APPLICATION_STATUS_UPDATED',
        title: template.title,
        body: template.body(updated.casting.title),
        link: '/dashboard/candidatures',
      });
    }

    return this.withSignedPhotos(updated);
  }

  // ---------------------------------------------------------------------------
  // Côté administration
  // ---------------------------------------------------------------------------

  async listForAdminCasting(
    adminId: string,
    castingId: string,
    filters: CastingApplicationsQueryDto,
    context: AuditContext,
  ): Promise<{ items: RecruiterApplicationView[]; total: number; take: number; skip: number }> {
    const casting = await this.prisma.casting.findUnique({
      where: { id: castingId },
      select: { id: true },
    });
    if (!casting) {
      throw new NotFoundException('Casting introuvable.');
    }

    const where: Prisma.ApplicationWhereInput = {
      castingId,
      ...(filters.status ? { status: filters.status } : {}),
    };
    const [applications, total] = await this.prisma.$transaction([
      this.prisma.application.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters.take,
        skip: filters.skip,
        include: {
          casting: {
            select: {
              id: true,
              title: true,
              city: true,
              eventDate: true,
              applicationDeadline: true,
              status: true,
              organization: { select: { id: true, name: true } },
            },
          },
          profile: {
            select: {
              id: true,
              userId: true,
              displayName: true,
              city: true,
              level: true,
              bio: true,
              photos: {
                where: {
                  moderationStatus: ModerationStatus.APPROVED,
                  visibilityConsent: {
                    in: [ProfileVisibility.VERIFIED_AGENCIES, ProfileVisibility.PUBLIC],
                  },
                },
                orderBy: { createdAt: 'desc' },
                select: { id: true, kind: true, storageKey: true },
              },
            },
          },
        },
      }),
      this.prisma.application.count({ where }),
    ]);

    await this.audit.log({
      actorId: adminId,
      action: 'casting.applications.admin_viewed',
      entityType: 'casting',
      entityId: castingId,
      metadata: { count: applications.length },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      items: await Promise.all(applications.map((application) => this.withSignedPhotos(application))),
      total,
      take: filters.take,
      skip: filters.skip,
    };
  }

  // ---------------------------------------------------------------------------
  // Aides internes
  // ---------------------------------------------------------------------------

  private async requireOwnedCasting(
    userId: string,
    castingId: string,
  ): Promise<{ id: string }> {
    const casting = await this.prisma.casting.findUnique({
      where: { id: castingId },
      select: { id: true, organizationId: true },
    });
    if (!casting) {
      throw new NotFoundException('Casting introuvable.');
    }
    await this.organizations.requireVerifiedRecruiterOrganization(
      userId,
      casting.organizationId,
    );
    return casting;
  }

  private async withSignedPhotos(
    application: Application & {
      casting: OwnedApplicationView['casting'];
      profile: {
        id: string;
        userId: string;
        displayName: string;
        city: string;
        level: ProfileLevel;
        bio: string | null;
        photos: Array<{ id: string; kind: string; storageKey: string }>;
      };
    },
  ): Promise<RecruiterApplicationView> {
    return {
      ...this.toOwnedView(application),
      profile: {
        id: application.profile.id,
        displayName: application.profile.displayName,
        city: application.profile.city,
        level: application.profile.level,
        bio: application.profile.bio,
        photos: await Promise.all(
          application.profile.photos.map(async (photo) => {
            const signed = await this.storage.createDownloadUrl(photo.storageKey);
            return {
              id: photo.id,
              kind: photo.kind,
              url: signed.url,
              urlExpiresAt: signed.expiresAt,
            };
          }),
        ),
      },
    };
  }

  private toOwnedView(
    application: Application & { casting: OwnedApplicationView['casting'] },
  ): OwnedApplicationView {
    return {
      id: application.id,
      status: application.status,
      coverMessage: application.coverMessage,
      consentText: application.consentText,
      consentAt: application.consentAt,
      viewedAt: application.viewedAt,
      shortlistedAt: application.shortlistedAt,
      selectedAt: application.selectedAt,
      declinedAt: application.declinedAt,
      withdrawnAt: application.withdrawnAt,
      createdAt: application.createdAt,
      updatedAt: application.updatedAt,
      casting: application.casting,
    };
  }
}
