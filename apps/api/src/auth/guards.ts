import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { can, Permission } from '@masar/shared';
import { AppError } from '../common/errors';
import { CONFIG, Config } from '../config';
import { AuthedRequest, IS_PUBLIC, REQUIRED_PERMISSION, SESSION_COOKIE } from './auth.types';
import { SessionService } from './session.service';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Applied to every route. Accepts the session as an httpOnly cookie (web) or a Bearer
 * token (mobile apps). Routes marked @Public() skip the check.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);

    const bearer = req.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    const cookie: string | undefined = req.cookies?.[SESSION_COOKIE];

    // Cookies are sent automatically by browsers, so a state-changing request that
    // relies on one must come from our own web origin (cross-site request forgery).
    if (!bearer && cookie && !SAFE_METHODS.has(req.method)) {
      const origin = req.get('origin');
      if (origin && !this.config.WEB_ORIGINS.includes(origin)) {
        throw AppError.forbidden('Request origin is not allowed');
      }
    }
    if (isPublic) return true;

    const token = bearer ?? cookie;
    if (!token) throw AppError.unauthenticated();
    const resolved = await this.sessions.resolve(token);
    if (!resolved) throw AppError.unauthenticated();
    if (resolved.blocked === 'user') throw new AppError(403, 'account_disabled', 'This account is disabled');
    if (resolved.blocked === 'tenant') throw new AppError(403, 'tenant_suspended', 'This company account is suspended');

    req.auth = { user: resolved.user, tenant: resolved.tenant, sessionId: resolved.sessionId };
    return true;
  }
}

/** Enforces @RequirePermission(). Runs after SessionGuard. */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission | undefined>(REQUIRED_PERMISSION, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required) return true;
    const auth = context.switchToHttp().getRequest<AuthedRequest>().auth;
    if (!auth) throw AppError.unauthenticated();
    if (!can(auth.user.role, required)) throw AppError.forbidden();
    return true;
  }
}
