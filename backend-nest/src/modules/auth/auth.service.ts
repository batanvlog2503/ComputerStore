import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { Model } from 'mongoose';
import { Cart } from '../../schemas/cart.schema.js';
import { RefreshToken } from '../../schemas/refresh-token.schema.js';
import { UserDocument } from '../../schemas/user.schema.js';
import { UserStatus } from '../users/enums/user.enum.js';
import { UsersService } from '../users/users.service.js';
import type { IJwtPayload } from './auth.interface.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';

// Luồng token (giữ y hệt backend cũ để FE axiosInstance chạy được):
// - login: trả accessToken (8h) + refreshToken (3d) trong BODY, FE lưu localStorage
// - refreshToken được lưu ở collection refreshtokens
// - /auth/refresh-token: xoá token cũ, cấp cặp token mới (rotation)
// - logout: xoá refreshToken khỏi DB
@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    @InjectModel(RefreshToken.name)
    private readonly refreshTokenModel: Model<RefreshToken>,
    @InjectModel(Cart.name) private readonly cartModel: Model<Cart>,
  ) {}

  async register(dto: RegisterDto) {
    if (await this.usersService.findByEmail(dto.email)) {
      throw new ConflictException('Email already exists');
    }
    const user = await this.usersService.create({
      username: dto.username,
      email: dto.email,
      phone: dto.phone,
      password: await bcrypt.hash(dto.password, 10),
    });
    // Tạo sẵn giỏ hàng cho user mới (backend cũ quên bước này
    // nên user mới không thêm được vào giỏ).
    await this.cartModel.updateOne(
      { user_id: user._id },
      { $setOnInsert: { user_id: user._id } },
      { upsert: true },
    );
    return this.usersService.withoutPassword(user.toObject());
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) throw new BadRequestException("User doesn't exists");

    // Dùng 400 (không dùng 401/403) vì FE axiosInstance gặp 401/403
    // sẽ tự gọi refresh-token rồi chuyển sang trang /403.
    if (user.status === UserStatus.BLOCKED) {
      throw new BadRequestException('Tài khoản của bạn đã bị khóa vô thời hạn');
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatch) throw new BadRequestException('Invalid Password');

    // mỗi user chỉ giữ 1 phiên: đăng nhập mới => xoá refresh token cũ
    await this.refreshTokenModel.deleteMany({ user_id: user._id });

    const { accessToken, refreshToken } = await this.issueTokens(user);

    return {
      user: this.usersService.withoutPassword(user.toObject()),
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      createAt: new Date(),
    };
  }

  async refresh(refreshToken?: string) {
    if (!refreshToken)
      throw new UnauthorizedException('Refresh Token Expired !!! ');

    const tokenInDB = await this.refreshTokenModel.findOne({ refreshToken });
    if (!tokenInDB) throw new ForbiddenException('Invalid Refresh Token !!!');

    let decoded: IJwtPayload;
    try {
      decoded = await this.jwtService.verifyAsync<IJwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('REFRESH_TOKEN_SECRET'),
      });
    } catch {
      await this.refreshTokenModel.deleteOne({ refreshToken });
      throw new ForbiddenException('Invalid Refresh Token !!!');
    }

    const user = await this.usersService.findById(decoded._id);
    if (!user) throw new NotFoundException('User not found');

    // Rotation: token cũ chỉ dùng được 1 lần
    await this.refreshTokenModel.deleteOne({ refreshToken });
    return this.issueTokens(user);
  }

  async logout(userId: string, refreshToken?: string) {
    if (!refreshToken)
      throw new BadRequestException('Missing userId or refreshToken');
    await this.refreshTokenModel.deleteOne({ user_id: userId, refreshToken });
    return 'Logout successfully';
  }

  // Ký access + refresh token và lưu refresh token vào DB
  private async issueTokens(user: UserDocument) {
    const payload: IJwtPayload = {
      _id: String(user._id),
      username: user.username,
      email: user.email,
      role: user.role,
    };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.config.getOrThrow<string>('ACCESS_TOKEN_SECRET'),
      expiresIn: this.config.get('ACCESS_TOKEN_EXPIRES_IN', '8h'),
    });
    // jti ngẫu nhiên: 2 lần ký trong cùng 1 giây vẫn ra 2 token khác nhau
    // (nếu không, token mới trùng token cũ và rotation mất tác dụng)
    const refreshToken = await this.jwtService.signAsync(
      { ...payload, jti: randomUUID() },
      {
        secret: this.config.getOrThrow<string>('REFRESH_TOKEN_SECRET'),
        expiresIn: this.config.get('REFRESH_TOKEN_EXPIRES_IN', '3d'),
      },
    );
    await this.refreshTokenModel.create({ user_id: user._id, refreshToken });
    return { accessToken, refreshToken };
  }
}
