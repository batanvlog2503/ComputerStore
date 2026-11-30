import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { UserVoucherStatus } from '../modules/vouchers/enums/voucher.enum.js';

// Voucher mà user đã "nhận" (claim) vào ví. Dùng xong => status = used.
@Schema({
  collection: 'uservouchers',
  timestamps: { createdAt: 'received_at', updatedAt: false },
})
export class UserVoucher {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user_id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'Voucher', required: true })
  voucher_id: Types.ObjectId;

  @Prop({
    type: String,
    enum: UserVoucherStatus,
    default: UserVoucherStatus.AVAILABLE,
  })
  status: UserVoucherStatus; // available, used
  @Prop({ type: Date, default: null })
  used_at: Date | null;

  received_at: Date;
}

export type UserVoucherDocument = HydratedDocument<UserVoucher>;
export const UserVoucherSchema = SchemaFactory.createForClass(UserVoucher);
// mỗi user chỉ nhận 1 lần mỗi voucher
UserVoucherSchema.index({ user_id: 1, voucher_id: 1 }, { unique: true });
