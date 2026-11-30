import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UsersService } from '../modules/users/users.service.js';
import type { AuthUser, IJwtPayload } from '../modules/auth/auth.interface.js';
import { UserStatus } from '../modules/users/enums/user.enum.js';

// Luồng:
// 1. Lấy token từ header Authorization: Bearer <token>
// 2. Verify chữ ký bằng ACCESS_TOKEN_SECRET + kiểm tra hạn (exp)
// 3. Token hợp lệ mới gọi validate(payload)
// 4. Giá trị validate() trả về => req.user
//
// Express cũ chỉ decode token (req.user = payload). Ở đây đọc lại user từ DB
// để: không lộ password, user bị khoá (blocked) bị chặn ngay lập tức.
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly usersService: UsersService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('ACCESS_TOKEN_SECRET'),
    });
  }

  async validate(payload: IJwtPayload): Promise<AuthUser> {
    const user = await this.usersService.findAuthUser(payload._id);
    if (!user) throw new UnauthorizedException('Unauthorized');
    if (user.status === UserStatus.BLOCKED) {
      throw new UnauthorizedException(
        'Tài khoản của bạn đã bị khóa vô thời hạn',
      );
    }
    return user;
  }
}
