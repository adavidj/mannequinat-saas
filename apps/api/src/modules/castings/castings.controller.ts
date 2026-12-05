import { Controller, Get, Param, Query } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailVerifiedRequired } from '../../common/decorators/email-verified.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CastingsService } from './castings.service';
import { CastingSearchQueryDto, castingSearchQuerySchema } from './dto/casting.dto';

type AuthenticatedUser = { id: string };

@Controller('castings')
@Roles(UserRole.MODELE)
@EmailVerifiedRequired()
export class CastingsController {
  constructor(private readonly castings: CastingsService) {}

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(castingSearchQuerySchema)) query: CastingSearchQueryDto,
  ) {
    return this.castings.listPublishedForModel(user.id, query);
  }

  @Get(':castingId')
  async get(@CurrentUser() user: AuthenticatedUser, @Param('castingId') castingId: string) {
    return this.castings.getPublishedForModel(user.id, castingId);
  }
}
