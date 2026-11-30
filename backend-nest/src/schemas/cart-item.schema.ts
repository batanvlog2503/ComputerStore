import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({ collection: 'cartitems' })
export class CartItem {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Cart',
    required: true,
    index: true,
  })
  cart_id: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, ref: 'ProductVariant', required: true })
  // Thể loại Product
  
  variant_id: Types.ObjectId;

  @Prop({ default: 1, min: 1 })
  quantity: number;
}

export type CartItemDocument = HydratedDocument<CartItem>;
export const CartItemSchema = SchemaFactory.createForClass(CartItem);
