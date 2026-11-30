import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import {
  DiscountType,
  VoucherStatus,
  VoucherType,
} from '../modules/vouchers/enums/voucher.enum.js';

@Schema({
  collection: 'vouchers',
  timestamps: { createdAt: 'created_at', updatedAt: false },
})
export class Voucher {
  @Prop({ required: true, unique: true, maxlength: 50 })
  code: string;

  // product: giảm tiền hàng, shipping: giảm phí vận chuyển
  @Prop({
    type: String,
    enum: VoucherType,
    required: true,
    default: VoucherType.PRODUCT,
  })
  voucher_type: VoucherType; // product hoặc shipping

  @Prop({ type: String, enum: DiscountType, required: true })
  discount_type: DiscountType; // percent or fixed

  @Prop({
    required: true,
    default: 0,
    min: 0,
    validate: {
      validator: function (this: Voucher, value: number) {
        return this.discount_type === DiscountType.PERCENT
          ? value <= 100
          : true;
      },
      message: 'Giảm phần trăm không được vượt quá 100%',
    },
  })
  discount_value: number; // giá trị giảm ví dụ percent thì là 20%

  @Prop({ type: Number, default: null })
  max_discount: number | null; // số tiền giảm max(chỉ áp dụng percent)

  @Prop({ default: 0, min: 0 })
  min_order_value: number; // đơn tối thiểu để sử dụng được voucher

  // số lượt còn lại có thể nhận
  @Prop({ default: 0, min: 0 })
  quantity: number;

  @Prop({ required: true })
  start_date: Date;

  @Prop({ required: true })
  end_date: Date;

  @Prop({ type: String, enum: VoucherStatus, default: VoucherStatus.ACTIVE })
  status: VoucherStatus; //active, inactive, expired

  created_at: Date;
}

export type VoucherDocument = HydratedDocument<Voucher>;
export const VoucherSchema = SchemaFactory.createForClass(Voucher);
