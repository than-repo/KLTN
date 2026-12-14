import { Injectable, Dependencies, ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { UserRole } from 'generated/prisma/enums';
import type { RequestWithUser } from 'src/common/interfaces/request-with-user';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
@Dependencies(Reflector)
export class RolesGuard {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context) {
    const executionContext = context as ExecutionContext;
    const requiredRoles = this.reflector.getAllAndOverride<
      UserRole[] | undefined
    >(ROLES_KEY, [executionContext.getHandler(), executionContext.getClass()]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const { user } = executionContext
      .switchToHttp()
      .getRequest<Partial<RequestWithUser>>();

    if (!user || !user.role) {
      throw new ForbiddenException('User role is missing from token');
    }

    const hasRequiredRole = requiredRoles.includes(user.role);

    if (!hasRequiredRole) {
      throw new ForbiddenException(`Access denied`);
    }
    return true;
  }
}
