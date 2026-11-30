import { IsEnum, IsNotEmpty } from 'class-validator';
import { UserStatus } from '../enums/user.enum.js';

// PATCH /admin/users/:id/status
export class UpdateUserStatusDto {
  @IsNotEmpty({ message: 'Trạng thái không được để trống' })
  @IsEnum(UserStatus, { message: 'Trạng thái không hợp lệ' })
  status: UserStatus;
}
