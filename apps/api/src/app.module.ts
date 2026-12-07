import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaModule } from './prisma/prisma.module';
import { ConfigModule } from './config/config.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { AccountModule } from './modules/account/account.module';
import { UsersModule } from './modules/users/users.module';
import { RolesGuard } from './common/guards/roles.guard';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { EmailVerifiedGuard } from './common/guards/email-verified.guard';
import { RateLimitModule } from './rate-limit/rate-limit.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { PhotosModule } from './modules/photos/photos.module';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { DiscoveryModule } from './modules/discovery/discovery.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { ReportsModule } from './modules/reports/reports.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AdminModule } from './modules/admin/admin.module';
import { BillingModule } from './modules/billing/billing.module';
import { CastingsModule } from './modules/castings/castings.module';
import { HealthModule } from './modules/health/health.module';
import { ObservabilityModule } from './observability/observability.module';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    ObservabilityModule,
    HealthModule,
    AuditModule,
    AuthModule,
    AccountModule,
    UsersModule,
    RateLimitModule,
    ProfilesModule,
    PhotosModule,
    OrganizationsModule,
    DiscoveryModule,
    MessagingModule,
    ReportsModule,
    NotificationsModule,
    AdminModule,
    BillingModule,
    CastingsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: EmailVerifiedGuard,
    },
  ],
})
export class AppModule {}
