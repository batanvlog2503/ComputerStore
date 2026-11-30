import { BadRequestException } from '@nestjs/common';
import type { Voucher } from '../../schemas/voucher.schema.js';
import {
  DiscountType,
  VoucherStatus,
  VoucherType,
} from './enums/voucher.enum.js';

// Hàm thuần (pure function) tính tiền giảm của voucher.
// Dùng chung cho POST /voucher/apply (xem trước) và POST /order/add (tính thật).

// Kiểm tra voucher còn dùng được cho đơn có giá trị orderTotal
export function assertVoucherUsable(
  voucher: Voucher,
  orderTotal: number,
  type?: VoucherType,
) {
  const now = new Date();
  if (voucher.start_date && new Date(voucher.start_date) > now) {
    throw new BadRequestException('Voucher chưa đến thời gian sử dụng');
  }
  if (voucher.end_date && new Date(voucher.end_date) < now) {
    throw new BadRequestException('Voucher đã hết hạn');
  }
  if (voucher.status !== VoucherStatus.ACTIVE) {
    throw new BadRequestException('Voucher không còn khả dụng');
  }
  if (type && voucher.voucher_type !== type) {
    throw new BadRequestException(
      type === VoucherType.SHIPPING
        ? 'Voucher không phải loại vận chuyển'
        : 'Voucher không phải loại giảm sản phẩm',
    );
  }
  const minOrderValue = Number(voucher.min_order_value || 0);
  if (orderTotal < minOrderValue) {
    throw new BadRequestException(
      `Đơn hàng phải từ ${minOrderValue.toLocaleString('vi-VN')}đ`,
    );
  }
}

// base: số tiền bị giảm trên đó (tiền hàng hoặc phí ship)
// percent: base * value% (không quá max_discount); fixed: value. Không vượt quá base.
export function calculateDiscount(voucher: Voucher, base: number): number {
  let discount = 0;
  if (voucher.discount_type === DiscountType.PERCENT) {
    discount = (base * Number(voucher.discount_value)) / 100;
    if (voucher.max_discount && discount > Number(voucher.max_discount)) {
      discount = Number(voucher.max_discount);
    }
  } else if (voucher.discount_type === DiscountType.FIXED) {
    discount = Number(voucher.discount_value);
  }
  return Math.min(discount, base);
}
