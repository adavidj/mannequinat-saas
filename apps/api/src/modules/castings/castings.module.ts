import { Module } from '@nestjs/common';

import { AuditModule } from '../../audit/audit.module';
import { ConfigModule } from '../../config/config.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { AdminCastingsController } from './admin-castings.controller';
import { ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';
import { CastingsController } from './castings.controller';
import { CastingsService } from './castings.service';
import { RecruiterCastingsController } from './recruiter-castings.controller';

@Module({
  imports: [AuditModule, ConfigModule, PrismaModule, OrganizationsModule, EntitlementsModule],
  controllers: [
    CastingsController,
    ApplicationsController,
    RecruiterCastingsController,
    AdminCastingsController,
  ],
  providers: [CastingsService, ApplicationsService, ObjectStorageService],
  exports: [CastingsService, ApplicationsService],
})
export class CastingsModule {}
