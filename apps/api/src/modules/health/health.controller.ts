import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';

import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../prisma/prisma.service';

type CheckResult = { status: 'up' | 'down'; latencyMs: number; detail?: string };

/**
 * Sonde de disponibilité pour l'hébergeur et la supervision.
 * 200 si la base répond, 503 sinon : un déploiement ne reçoit du trafic que si
 * ses dépendances critiques sont joignables.
 */
@Controller('health')
@Public()
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    const checks: Record<string, CheckResult> = {
      database: await this.checkDatabase(),
    };
    const healthy = Object.values(checks).every((check) => check.status === 'up');
    const payload = {
      status: healthy ? 'ok' : 'degraded',
      service: 'modelbenin-api',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      checks,
    };
    if (!healthy) {
      throw new ServiceUnavailableException(payload);
    }
    return payload;
  }

  private async checkDatabase(): Promise<CheckResult> {
    const startedAt = process.hrtime.bigint();
    try {
      await this.prisma.$queryRawUnsafe('SELECT 1');
      return {
        status: 'up',
        latencyMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000),
      };
    } catch (error: unknown) {
      return {
        status: 'down',
        latencyMs: Math.round(Number(process.hrtime.bigint() - startedAt) / 1_000_000),
        detail: error instanceof Error ? error.message : 'erreur inconnue',
      };
    }
  }
}
