import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../common/decorators/auth.decorators';
import { RateLimitService } from '../rate-limit.service';

@Injectable()
export class ApiRateLimitGuard implements CanActivate {
  constructor(private readonly rateLimit: RateLimitService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const rawPath = request.path ?? request.url ?? '';
    const path = rawPath.split('?')[0] ?? '';

    if (path === '/health/live') {
      return true;
    }

    const actor = request.user?.id ? `u:${request.user.id}` : `ip:${request.ip ?? 'unknown'}`;
    if (path === '/health/ready') {
      await this.rateLimit.consume({
        key: `api-health-ready:ip:${request.ip ?? 'unknown'}`,
        limit: 30,
        windowSeconds: 60,
      });
      return true;
    }

    const isMediaConfirmRoute =
      path.includes('/profile/avatar/confirm') || path.endsWith('/confirm');
    const isUploadRoute =
      path.includes('/storage/upload') || path.includes('/attachments/upload-url');

    await this.rateLimit.consume({
      key: isMediaConfirmRoute
        ? `api-media-confirm:${actor}`
        : isUploadRoute
          ? `api-upload:${actor}`
          : `api-global:${actor}`,
      limit: isMediaConfirmRoute ? 15 : isUploadRoute ? 20 : 180,
      windowSeconds: 60,
    });

    return true;
  }
}

