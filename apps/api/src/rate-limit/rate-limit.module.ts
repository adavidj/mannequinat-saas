import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import Redis from 'ioredis';

import { AppConfigService } from '../config/app-config.service';
import { ConfigModule } from '../config/config.module';
import { REDIS_CLIENT, RedisThrottlerStorageService } from './redis-throttler.storage';

/**
 * Le stockage Redis et le client partagent la même configuration : ils vivent
 * dans un module dédié pour être visibles à la fois par le module de rate
 * limiting et par les options du throttler.
 */
@Module({
  imports: [ConfigModule],
  providers: [
    RedisThrottlerStorageService,
    {
      provide: REDIS_CLIENT,
      inject: [AppConfigService],
      useFactory: (config: AppConfigService) =>
        new Redis(config.redisUrl, { maxRetriesPerRequest: 1, enableOfflineQueue: false }),
    },
  ],
  exports: [RedisThrottlerStorageService],
})
export class RedisThrottlerStorageModule {}

@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      // `useFactory` ne résout que les providers des modules listés ici : le
      // stockage Redis doit donc être fourni par un module importé, pas par
      // `RateLimitModule` lui-même.
      imports: [ConfigModule, RedisThrottlerStorageModule],
      inject: [AppConfigService, RedisThrottlerStorageService],
      useFactory: (config: AppConfigService, storage: RedisThrottlerStorageService) => ({
        throttlers: [
          {
            name: 'short',
            ttl: 60_000,
            limit: 30,
            blockDuration: 60_000,
          },
          {
            name: 'medium',
            ttl: 300_000,
            limit: 100,
            blockDuration: 300_000,
          },
        ],
        storage,
      }),
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}
