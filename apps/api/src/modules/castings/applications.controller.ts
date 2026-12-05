import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Request } from 'express';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailVerifiedRequired } from '../../common/decorators/email-verified.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApplicationsService } from './applications.service';
import {
  ApplyToCastingDto,
  MyApplicationsQueryDto,
  applyToCastingSchema,
  myApplicationsQuerySchema,
} from './dto/application.dto';

type AuthenticatedUser = { id: string };

@Controller('applications')
@Roles(UserRole.MODELE)
@EmailVerifiedRequired()
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Post(':castingId')
  async apply(
    @CurrentUser() user: AuthenticatedUser,
    @Param('castingId') castingId: string,
    @Body(new ZodValidationPipe(applyToCastingSchema)) body: ApplyToCastingDto,
    @Req() request: Request,
  ) {
    return this.applications.apply(user.id, castingId, body, this.auditContext(request));
  }

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(myApplicationsQuerySchema)) query: MyApplicationsQueryDto,
  ) {
    return this.applications.listMine(user.id, query);
  }

  @Get(':applicationId')
  async get(@CurrentUser() user: AuthenticatedUser, @Param('applicationId') applicationId: string) {
    return this.applications.getMine(user.id, applicationId);
  }

  @Post(':applicationId/withdraw')
  async withdraw(
    @CurrentUser() user: AuthenticatedUser,
    @Param('applicationId') applicationId: string,
    @Req() request: Request,
  ) {
    return this.applications.withdraw(user.id, applicationId, this.auditContext(request));
  }

  private auditContext(request: Request): { ipAddress: string | null; userAgent: string | null } {
    return { ipAddress: request.ip ?? null, userAgent: request.headers['user-agent'] ?? null };
  }
}
