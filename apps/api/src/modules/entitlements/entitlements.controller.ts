import { Controller, Get } from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { EmailVerifiedRequired } from '../../common/decorators/email-verified.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { EntitlementsService, type EntitlementsSummary } from './entitlements.service';

type AuthenticatedUser = { id: string };

@Controller('entitlements')
@Roles(UserRole.MODELE, UserRole.AGENCE)
@EmailVerifiedRequired()
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  /** Droits et usage de la formule active, sans effet de bord de facturation. */
  @Get('me')
  async me(@CurrentUser() user: AuthenticatedUser): Promise<EntitlementsSummary> {
    return this.entitlements.summary(user.id);
  }
}
