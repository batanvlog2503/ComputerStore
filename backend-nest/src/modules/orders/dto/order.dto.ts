import {
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { OrderStatus, PaymentMethod } from '../enums/order.enum.js';

// POST /order/add - FE Checkout gửi:
// { cart_item_ids, address_id, payment_method, note, product_user_voucher_id, shipping_user_voucher_id }
// Tiền KHÔNG lấy từ FE: server tự tính lại từ giá trong DB.
export class CreateOrderDto {
  @IsArray({ message: 'cart_item_ids phải là mảng' })
  @ArrayNotEmpty({ message: 'Cart items not found' })
  @IsMongoId({ each: true, message: 'cart_item_ids không hợp lệ' })
  cart_item_ids: string[];

  @IsNotEmpty({ message: 'Address Id is required' })
  @IsMongoId({ message: 'Address Id is invalid' })
  address_id: string;

  @IsNotEmpty({ message: 'Payment method is required' })
  @IsEnum(PaymentMethod, { message: 'Payment method must be cod or bank' })
  payment_method: PaymentMethod;

  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Ghi chú tối đa 500 ký tự' })
  note?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsMongoId({ message: 'Voucher không hợp lệ' })
  product_user_voucher_id?: string | null;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsMongoId({ message: 'Voucher không hợp lệ' })
  shipping_user_voucher_id?: string | null;
}

// PATCH /admin/orders/:id/status  { status }
export class UpdateOrderStatusDto {
  @IsNotEmpty({ message: 'Status not found' })
  @IsEnum(OrderStatus, { message: 'Status is wrong value !!!' })
  status: OrderStatus;
}

// PUT /order/update/:id (admin) - chỉ cho sửa ghi chú và địa chỉ
export class UpdateOrderDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsMongoId({ message: 'Address Id is invalid' })
  address_id?: string;
}

// POST /order-item/add (admin)
export class CreateOrderItemDto {
  @IsMongoId() order_id: string;
  @IsMongoId() product_id: string;
  @IsMongoId() variant_id: string;

  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(1)
  quantity: number;
}

// PUT /order-item/update/:id (admin)
export class UpdateOrderItemDto {
  @IsOptional()
  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(1)
  quantity?: number;
}
