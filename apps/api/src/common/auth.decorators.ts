import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@osonfan/shared';

export const IS_PUBLIC = 'isPublic';
export const ROLES = 'roles';

/** Opt out of the global JWT guard (public lessons, QR links, health, login). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Restrict a route to the given roles. Enforced server-side by RolesGuard. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export interface RequestUser {
  id: string;
  email: string;
  role: Role;
}

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): RequestUser => {
  return ctx.switchToHttp().getRequest().user;
});
