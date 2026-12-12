import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import type { AppEnv } from '../config/env.validation';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly memoryMode: boolean;
  private readonly client: Redis | null;

  constructor(private readonly configService: ConfigService<AppEnv, true>) {
    const redisUrl = this.configService.get('REDIS_URL', { infer: true });
    if (redisUrl === 'memory') {
      this.memoryMode = true;
      this.client = null;
    } else {
      this.memoryMode = false;
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        enableReadyCheck: true,
        lazyConnect: true,
      });
    }
  }

  async connect(): Promise<void> {
    if (!this.client) {
      return;
    }
    if (this.client.status === 'wait') {
      await this.client.connect();
    }
  }

  getClient(): Redis {
    if (!this.client) {
      throw new Error('Redis client is disabled in memory mode');
    }
    return this.client;
  }

  async isHealthy(): Promise<boolean> {
    if (this.memoryMode) {
      return true;
    }
    if (!this.client) {
      return false;
    }
    try {
      await this.connect();
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client && this.client.status !== 'end') {
      await this.client.quit();
    }
  }
}
