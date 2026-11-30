import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ContactStatus } from '../enums/contact-message.enum.js';

// POST /contact/contact-message/add
export class CreateContactMessageDto {
  @IsNotEmpty({ message: 'Họ và tên không được để trống' })
  @IsString()
  @MaxLength(100)
  name: string;

  @IsNotEmpty({ message: 'Email không được để trống' })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsNotEmpty({ message: 'Nội dung liên hệ không được để trống' })
  @IsString()
  @MaxLength(2000, { message: 'Nội dung tối đa 2000 ký tự' })
  message: string;
}

export class UpdateContactStatusDto {
  @IsEnum(ContactStatus, { message: 'Trạng thái không hợp lệ' })
  status: ContactStatus;
}
