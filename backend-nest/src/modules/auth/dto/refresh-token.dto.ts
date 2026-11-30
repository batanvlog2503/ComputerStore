import { IsOptional, IsString } from 'class-validator';

// POST /auth/refresh-token và /auth/logout  { refreshToken }
// Để optional: service tự trả đúng mã lỗi cũ (401) khi thiếu.
export class RefreshTokenDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
