import type { Types } from 'mongoose';
import type { UserRole, UserStatus } from '../users/enums/user.enum.js';

// Nội dung được ký vào access/refresh token
export interface IJwtPayload {
  _id: string;
  username: string;
  email: string;
  role: UserRole;
  iat?: number;
  exp?: number;
}

// req.user sau khi qua JwtAuthGuard (user lấy từ DB, đã bỏ password)
export interface AuthUser {
  _id: Types.ObjectId;
  username: string;
  email: string;
  phone?: string;
  role: UserRole;
  status: UserStatus;
  created_at?: Date;
  updated_at?: Date;
}
