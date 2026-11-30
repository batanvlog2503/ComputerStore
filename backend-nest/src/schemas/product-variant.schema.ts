import { Prop, raw, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { UseCase } from '../modules/products/enums/product.enum.js';
import {
  StorageType,
  VariantStatus,
} from '../modules/product-variants/enums/product-variant.enum.js';

export interface VariantSpecs {
  cpu: string; // "Intel Core i5-13420H"
  ram: number; // 16 (GB) - lưu số để filter/sort
  storage_capacity: number; // 512 (GB)
  storage_type: StorageType;
  gpu: string; // "RTX 4050"
  screen_size: number; // 15.6 (inch)
  screen_resolution?: string; // "Full HD", "2.5K"
}

// Một cấu hình cụ thể của sản phẩm: có SKU, giá, tồn kho riêng
@Schema({ collection: 'productvariants' })
export class ProductVariant {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Product',
    required: true,
    index: true,
  })
  product_id: Types.ObjectId;

  @Prop({ required: true, unique: true, maxlength: 100 })
  sku: string;

  @Prop({ required: true, maxlength: 255 })
  config_name: string;

  // raw(): object lồng nhau (không phải sub-document, không có _id riêng)
  @Prop(
    raw({
      cpu: { type: String, required: true },
      ram: { type: Number, required: true },
      storage_capacity: { type: Number, required: true },
      storage_type: {
        type: String,
        enum: StorageType,
        default: StorageType.SSD,
      },
      gpu: { type: String, required: true },
      screen_size: { type: Number, required: true },
      screen_resolution: { type: String },
    }),
  )
  specs: VariantSpecs;

  @Prop({ required: true, min: 0 })
  price: number;

  @Prop({ type: Number, min: 0, default: null })
  discount_price: number | null;

  @Prop({ required: true, default: 0, min: 0 })
  stock: number;

  @Prop({ type: String, enum: VariantStatus, default: VariantStatus.ACTIVE })
  status: VariantStatus; // trạng thái của san phẩm này active, OUT_OF_STOCK, discontinued

  @Prop({ type: String, enum: UseCase, required: true })
  use_case: UseCase; // thể loại của máy như gaming, notebook, ...
}

export type ProductVariantDocument = HydratedDocument<ProductVariant>;
export const ProductVariantSchema =
  SchemaFactory.createForClass(ProductVariant);
