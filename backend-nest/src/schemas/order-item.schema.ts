import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

// Snapshot tại thời điểm đặt hàng: tên, ảnh, sku, giá được COPY vào đây,
// sau này sản phẩm đổi giá/đổi tên thì đơn cũ vẫn đúng.
@Schema({ collection: 'orderitems', timestamps: true })
export class OrderItem {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Order',
    required: true,
    index: true,
  })
  order_id: Types.ObjectId;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Product',
    required: true,
    index: true,
  })
  product_id: Types.ObjectId;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'ProductVariant',
    required: true,
    index: true,
  })
  variant_id: Types.ObjectId;

  @Prop({ required: true, maxlength: 255 })
  product_name: string;

  @Prop({ type: String, default: null, maxlength: 500 })
  product_image: string | null;

  @Prop({ required: true, maxlength: 100 })
  sku: string;

  @Prop({ type: String, default: null, maxlength: 255 })
  config_name: string | null;

  @Prop({ required: true, min: 0 })
  price: number;

  @Prop({ type: Number, min: 0, default: null })
  discount_price: number | null;

  @Prop({ required: true, min: 1 })
  quantity: number;

  @Prop({ required: true, min: 0 })
  subtotal: number;
}

export type OrderItemDocument = HydratedDocument<OrderItem>;
export const OrderItemSchema = SchemaFactory.createForClass(OrderItem);
