import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

@Schema({ collection: 'productimages' })
export class ProductImage {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Product',
    required: true,
    index: true,
  })
  product_id: Types.ObjectId;

  // vd: /product/product-1788757640509-266555840.jpg
  @Prop({ required: true, maxlength: 500 })
  image_url: string;

  // ảnh đại diện của sản phẩm (mỗi sản phẩm chỉ 1 ảnh is_main = true)
  @Prop({ default: false })
  is_main: boolean;
}

export type ProductImageDocument = HydratedDocument<ProductImage>;
export const ProductImageSchema = SchemaFactory.createForClass(ProductImage);
