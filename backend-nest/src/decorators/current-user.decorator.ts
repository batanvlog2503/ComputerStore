import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthUser } from '../modules/auth/auth.interface.js';

// @CurrentUser() user  ==  req.user trong Express
// (JwtStrategy.validate() trả về gì thì req.user là cái đó)
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser | undefined => {
    const request = ctx.switchToHttp().getRequest<Request>();
    return request.user as AuthUser | undefined;
  },

  // trả về req.user trong Express
  //@CurrentUser() sẽ trả vể req.user
);
