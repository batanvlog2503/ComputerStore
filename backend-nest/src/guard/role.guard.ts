import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ROLES_KEY } from '../decorators/roles.decorators.js';
import { UserRole } from '../modules/users/enums/user.enum.js';
import type { AuthUser } from '../modules/auth/auth.interface.js';

// @UseGuards(JwtAuthGuard, RolesGuard): chạy từ trái sang phải.
// JwtAuthGuard gắn req.user xong, RolesGuard mới đọc được req.user.role.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY, // lấy role key ở roles.decorators
      [context.getHandler(), context.getClass()],
    );

    // Route không gắn @Roles() thì chỉ cần đăng nhập
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const user = context.switchToHttp().getRequest<Request>().user as
      AuthUser | undefined;
    if (!user) throw new UnauthorizedException('Unauthorized');

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException('Forbidden');
    }
    return true;
  }
}
