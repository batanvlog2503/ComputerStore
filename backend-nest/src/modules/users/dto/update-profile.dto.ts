import { IsOptional, IsString, MaxLength } from 'class-validator';

// PATCH /user/me, PUT /user/update/me, PATCH /admin/users/update/:id
export class UpdateProfileDto {
  @IsOptional()
  @IsString({ message: 'Tên đăng nhập phải là chuỗi' })
  @MaxLength(50, { message: 'Tên đăng nhập tối đa 50 ký tự' })
  username?: string;

  @IsOptional()
  @IsString({ message: 'Số điện thoại phải là chuỗi' })
  @MaxLength(20, { message: 'Số điện thoại tối đa 20 ký tự' })
  phone?: string;
}
