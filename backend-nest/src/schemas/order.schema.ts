import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../modules/orders/enums/order.enum.js';

@Schema({
  collection: 'orders',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class Order {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  user_id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Address', required: true })
  address_id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Voucher', default: null })
  voucher_id: Types.ObjectId | null;

  // vd: DH1788757640509 - khách ghi mã này vào nội dung chuyển khoản (SePay)
  @Prop({ required: true, unique: true, maxlength: 50 })
  order_code: string;

  
  @Prop({ required: true, min: 0 })
  subtotal: number; // tổng theo giá gốc

  @Prop({ default: 0, min: 0 })
  product_discount: number; // giảm do giá khuyến mãi của variant

  @Prop({ default: 0, min: 0 })
  voucher_discount: number; // tổng giảm từ 2 voucher (shipping và product)

  @Prop({ default: 0, min: 0 })
  shipping_fee: number;

  @Prop({ required: true, min: 0 })
  total_amount: number; // tổng số tiền trả cuối cùng

  @Prop({ type: String, enum: OrderStatus, default: OrderStatus.PENDING })
  status: OrderStatus; // trạng thái đơn

  @Prop({ type: String, enum: PaymentMethod, required: true })
  payment_method: PaymentMethod; // code, bank

  @Prop({ type: String, enum: PaymentStatus, default: PaymentStatus.PENDING })
  payment_status: PaymentStatus; // trạng thái thanh toán paid...

  @Prop({ type: String, default: null })
  payment_reference: string | null; // mã tham chiếu giao dịch từ cổng thanh toán


  @Prop({ type: Number, default: null })
  sepay_transaction_id: number | null;
// id giao dịch bên sepay dùng để khớp với webhook
  @Prop({ type: Date, default: null })
  paid_at: Date | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'UserVoucher', default: null })
  product_user_voucher_id: Types.ObjectId | null;

  @Prop({ default: 0 })
  product_voucher_discount: number;

  @Prop({ type: String, default: null })
  product_voucher_code: string | null;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'UserVoucher', default: null })
  shipping_user_voucher_id: Types.ObjectId | null;

  @Prop({ default: 0 })
  shipping_voucher_discount: number;

  @Prop({ type: String, default: null })
  shipping_voucher_code: string | null;

  @Prop({ type: String, default: null, maxlength: 500 })
  note: string | null;

  @Prop({ type: Date, default: null })
  completed_at: Date | null;

  @Prop({ type: Date, default: null })
  cancelled_at: Date | null;

  created_at: Date;
  updated_at: Date;
}

export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
