import { Body, Controller, Get, Param, Patch, Query, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Request } from 'express';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailVerifiedRequired } from '../../common/decorators/email-verified.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApplicationsService } from './applications.service';
import { CastingsService } from './castings.service';
import {
  CastingApplicationsQueryDto,
  castingApplicationsQuerySchema,
} from './dto/application.dto';
import {
  AdminCastingQueryDto,
  ReviewCastingDto,
  adminCastingQuerySchema,
  reviewCastingSchema,
} from './dto/casting.dto';

type AuthenticatedUser = { id: string };

@Controller('admin/castings')
@Roles(UserRole.ADMIN)
@EmailVerifiedRequired()
export class AdminCastingsController {
  constructor(
    private readonly castings: CastingsService,
    private readonly applications: ApplicationsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(adminCastingQuerySchema)) query: AdminCastingQueryDto,
    @Req() request: Request,
  ) {
    return this.castings.listForAdmin(user.id, query, this.auditContext(request));
  }

  @Patch(':castingId/review')
  async review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Body(new ZodValidationPipe(reviewCastingSchema)) body: ReviewCastingDto,
    @Req() request: Request,
  ) {
    return this.castings.reviewByAdmin(
      user.id,
      castingId,
      body,
      this.auditContext(request),
    );
  }

  @Get(':castingId/applications')
  async listApplications(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Query(new ZodValidationPipe(castingApplicationsQuerySchema))
    query: CastingApplicationsQueryDto,
    @Req() request: Request,
  ) {
    return this.applications.listForAdminCasting(
      user.id,
      castingId,
      query,
      this.auditContext(request),
    );
  }

  private auditContext(request: Request): { ipAddress: string | null; userAgent: string | null } {
    return { ipAddress: request.ip ?? null, userAgent: request.headers['user-agent'] ?? null };
  }
}
