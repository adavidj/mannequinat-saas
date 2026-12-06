import { Module } from '@nestjs/common';

import { PrismaModule } from '../../prisma/prisma.module';
import { ObjectStorageService } from '../../storage/object-storage.service';
import { EntitlementsModule } from '../entitlements/entitlements.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { DiscoveryController } from './discovery.controller';
import { DiscoveryService } from './discovery.service';
import { SavedProfilesController } from './saved-profiles.controller';
import { SavedProfilesService } from './saved-profiles.service';

@Module({
  imports: [PrismaModule, OrganizationsModule, EntitlementsModule],
  controllers: [DiscoveryController, SavedProfilesController],
  providers: [DiscoveryService, SavedProfilesService, ObjectStorageService],
})
export class DiscoveryModule {}
