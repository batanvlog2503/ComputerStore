import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Thay middleware auth.js của Express.
// AuthGuard('jwt') gọi JwtStrategy: đọc "Authorization: Bearer <token>",
// verify chữ ký + hạn dùng, rồi gắn kết quả validate() vào req.user.
// - Đây là hàm Passport gọi sau khi JwtStrategy xử lý xong, và nhận kết quả của nó.
// - Có lỗi (err) hoặc không có user: ném lỗi 401, request dừng tại đây.
// - Có user: trả về user, và AuthGuard sẽ gán nó vào req.user.
// - Mục đích của việc override là để tự chọn lỗi trả ra. Nếu để mặc định thì lỗi cũng là 401, nhưng bạn không kiểm soát được nội dung.
// - canActivate không được viết lại, nên class này dùng bản có sẵn của AuthGuard('jwt')
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  // canActivate có sẵn trong đây rồi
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
