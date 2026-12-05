import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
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
  UpdateApplicationStatusDto,
  castingApplicationsQuerySchema,
  updateApplicationStatusSchema,
} from './dto/application.dto';
import {
  CreateCastingDto,
  OrganizationCastingQueryDto,
  UpdateCastingDto,
  createCastingSchema,
  organizationCastingQuerySchema,
  updateCastingSchema,
} from './dto/casting.dto';

type AuthenticatedUser = { id: string };

@Controller('organizations/me/castings')
@Roles(UserRole.AGENCE)
@EmailVerifiedRequired()
export class RecruiterCastingsController {
  constructor(
    private readonly castings: CastingsService,
    private readonly applications: ApplicationsService,
  ) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(organizationCastingQuerySchema)) query: OrganizationCastingQueryDto,
  ) {
    return this.castings.listForOrganization(user.id, query);
  }

  @Post()
  async create(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createCastingSchema)) body: CreateCastingDto,
    @Req() request: Request,
  ) {
    return this.castings.createForOrganization(user.id, body, this.auditContext(request));
  }

  @Get(':castingId')
  async get(@CurrentUser() user: AuthenticatedUser, @Param('castingId') castingId: string) {
    return this.castings.getForOrganization(user.id, castingId);
  }

  @Patch(':castingId')
  async update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Body(new ZodValidationPipe(updateCastingSchema)) body: UpdateCastingDto,
    @Req() request: Request,
  ) {
    return this.castings.updateForOrganization(
      user.id,
      castingId,
      body,
      this.auditContext(request),
    );
  }

  @Post(':castingId/submit')
  async submit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Req() request: Request,
  ) {
    return this.castings.submitForReview(user.id, castingId, this.auditContext(request));
  }

  @Post(':castingId/close')
  async close(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Req() request: Request,
  ) {
    return this.castings.closeOwnCasting(user.id, castingId, this.auditContext(request));
  }

  @Get(':castingId/applications')
  async listApplications(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Query(new ZodValidationPipe(castingApplicationsQuerySchema))
    query: CastingApplicationsQueryDto,
    @Req() request: Request,
  ) {
    return this.applications.listForCasting(
      user.id,
      castingId,
      query,
      this.auditContext(request),
    );
  }

  @Patch(':castingId/applications/:applicationId/status')
  async updateApplicationStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('applicationId') applicationId: string,
    @Body(new ZodValidationPipe(updateApplicationStatusSchema))
    body: UpdateApplicationStatusDto,
    @Req() request: Request,
  ) {
    return this.applications.updateStatus(
      user.id,
      applicationId,
      body,
      this.auditContext(request),
    );
  }

  private auditContext(request: Request): { ipAddress: string | null; userAgent: string | null } {
    return { ipAddress: request.ip ?? null, userAgent: request.headers['user-agent'] ?? null };
  }
}
