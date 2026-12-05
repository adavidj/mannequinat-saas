import { Module } from '@nestjs/common';

import { AuditModule } from '../../audit/audit.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';

@Module({
  imports: [AuditModule, PrismaModule, OrganizationsModule, EntitlementsModule],
  controllers: [MessagingController],
  providers: [MessagingService],
})
export class MessagingModule {}
