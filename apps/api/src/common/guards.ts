import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ROLES as ROLE_LIST, type Role } from '@osonfan/shared';
import { ENV, type Env } from '../config/env';
import { IS_PUBLIC, ROLES, type RequestUser } from './auth.decorators';

interface AccessPayload {
  sub: string;
  email: string;
  role: Role;
  typ: 'access';
}

/** Global guard: every route requires a valid access token unless marked @Public(). */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
    if (!token) throw new UnauthorizedException('Avtorizatsiya talab qilinadi');

    try {
      const payload = await this.jwt.verifyAsync<AccessPayload>(token, { secret: this.env.JWT_ACCESS_SECRET, algorithms: ['HS256'] });
      if (payload.typ !== 'access' || !ROLE_LIST.includes(payload.role)) throw new Error('bad token type');
      const user: RequestUser = { id: payload.sub, email: payload.email, role: payload.role };
      req.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Token yaroqsiz yoki muddati tugagan');
    }
  }
}

/** Global guard: checks @Roles() metadata. Runs after JwtAuthGuard. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [ctx.getHandler(), ctx.getClass()]);
    if (!required || required.length === 0) return true;
    const user: RequestUser | undefined = ctx.switchToHttp().getRequest().user;
    if (!user || !required.includes(user.role)) throw new ForbiddenException('Bu amal uchun ruxsat yo‘q');
    return true;
  }
}
