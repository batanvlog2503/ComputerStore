import {
  IsDateString,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { IsNumeric } from '../../../common/validators/is-numeric.validator.js';
import {
  DiscountType,
  VoucherStatus,
  VoucherType,
} from '../enums/voucher.enum.js';

// POST /admin/voucher/add
export class CreateVoucherDto {
  @IsNotEmpty({ message: 'Voucher code is required' })
  @IsString()
  @MaxLength(50, { message: 'Voucher code must be less than 50 characters' })
  code: string;

  @IsOptional()
  @IsEnum(VoucherType, { message: 'Loại voucher không hợp lệ' })
  voucher_type?: VoucherType;

  @IsNotEmpty({ message: 'Discount type is required' })
  @IsEnum(DiscountType, { message: 'Discount type must be percent or fixed' })
  discount_type: DiscountType;

  @IsNumeric(
    { min: 0 },
    { message: 'Discount value must be greater than or equal to 0' },
  )
  discount_value: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsNumeric(
    { min: 0 },
    { message: 'Max discount must be greater than or equal to 0' },
  )
  max_discount?: number | null;

  @IsOptional()
  @IsNumeric(
    { min: 0 },
    { message: 'Minimum order value must be greater than or equal to 0' },
  )
  min_order_value?: number;

  @IsOptional()
  @IsNumeric(
    { min: 0, int: true },
    { message: 'Quantity must be greater than or equal to 0' },
  )
  quantity?: number;

  @IsNotEmpty({ message: 'Start date is required' })
  @IsDateString({}, { message: 'Start date is invalid' })
  start_date: string;

  @IsNotEmpty({ message: 'End date is required' })
  @IsDateString({}, { message: 'End date is invalid' })
  end_date: string;

  @IsOptional()
  @IsEnum(VoucherStatus, { message: 'Invalid status' })
  status?: VoucherStatus;
}

// PUT /admin/voucher/update/:id - mọi field optional
export class UpdateVoucherDto {
  @IsOptional()
  @IsString()
  @MaxLength(50, { message: 'Voucher code must be less than 50 characters' })
  code?: string;

  @IsOptional()
  @IsEnum(VoucherType, { message: 'Loại voucher không hợp lệ' })
  voucher_type?: VoucherType;

  @IsOptional()
  @IsEnum(DiscountType, { message: 'Discount type must be percent or fixed' })
  discount_type?: DiscountType;

  @IsOptional()
  @IsNumeric(
    { min: 0 },
    { message: 'Discount value must be greater than or equal to 0' },
  )
  discount_value?: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsNumeric(
    { min: 0 },
    { message: 'Max discount must be greater than or equal to 0' },
  )
  max_discount?: number | null;

  @IsOptional()
  @IsNumeric(
    { min: 0 },
    { message: 'Minimum order value must be greater than or equal to 0' },
  )
  min_order_value?: number;

  @IsOptional()
  @IsNumeric(
    { min: 0, int: true },
    { message: 'Quantity must be greater than or equal to 0' },
  )
  quantity?: number;

  @IsOptional()
  @IsDateString({}, { message: 'Start date is invalid' })
  start_date?: string;

  @IsOptional()
  @IsDateString({}, { message: 'End date is invalid' })
  end_date?: string;

  @IsOptional()
  @IsEnum(VoucherStatus, { message: 'Invalid status' })
  status?: VoucherStatus;
}

// POST /voucher/claim  { voucherId }
export class ClaimVoucherDto {
  @IsNotEmpty({ message: 'Voucher ID is required' })
  @IsMongoId({ message: 'Voucher ID không hợp lệ' })
  voucherId: string;
}

// POST /voucher/apply  { code, order_total }
export class ApplyVoucherDto {
  @IsNotEmpty({ message: 'Voucher code is required' })
  @IsString()
  code: string;

  @IsNumeric({ min: 1 }, { message: 'Order total is invalid' })
  order_total: number;
}

// POST /voucher/validate  { code, orderAmount }
export class ValidateVoucherDto {
  @IsNotEmpty({ message: 'Voucher code is required' })
  @IsString()
  code: string;

  @IsNumeric({ min: 1 }, { message: 'Order amount is invalid' })
  orderAmount: number;
}
