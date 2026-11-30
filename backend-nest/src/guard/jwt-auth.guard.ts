import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Thay middleware auth.js của Express.
// AuthGuard('jwt') gọi JwtStrategy: đọc "Authorization: Bearer <token>",
// verify chữ ký + hạn dùng, rồi gắn kết quả validate() vào req.user.
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(err: any, user: any): TUser {
    if (err || !user) {
      throw err || new UnauthorizedException('Unauthorized');
    }
    return user;
  }
}

// Giống JwtAuthGuard nhưng KHÔNG bắt buộc đăng nhập:
// có token hợp lệ => req.user = user, không có => req.user = undefined.
// Dùng cho /wishlist/check/:productId (khách vãng lai vẫn gọi được).
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  handleRequest<TUser = any>(_err: any, user: any): TUser {
    return (user || undefined) as TUser;
  }
}
