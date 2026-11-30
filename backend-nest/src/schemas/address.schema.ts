import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({
  collection: 'addresses',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
// bản chất là dùng mongoose
export class Address {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'User',
    required: true,
    index: true,
  })
  user_id: Types.ObjectId;

  @Prop({ required: true, maxlength: 100 })
  receiver_name: string;

  @Prop({ required: true, maxlength: 20 })
  phone: string;

  @Prop({ required: true, maxlength: 100 })
  province: string;

  @Prop({ required: true, maxlength: 100 })
  district: string;

  @Prop({ required: true, maxlength: 100 })
  ward: string;

  @Prop({ required: true, maxlength: 255 })
  detail: string;

  @Prop({ default: false })
  is_default: boolean;
}

export type AddressDocument = HydratedDocument<Address>;
export const AddressSchema = SchemaFactory.createForClass(Address);
// Cái AddressSchema chính là model dùng 
