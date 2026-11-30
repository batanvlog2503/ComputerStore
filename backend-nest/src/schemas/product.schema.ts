import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Query, SchemaTypes, Types } from 'mongoose';
import {
  ProductStatus,
  UseCase,
} from '../modules/products/enums/product.enum.js';

// Sản phẩm "cha". Giá + tồn kho nằm ở ProductVariant, không nằm ở đây.
@Schema({
  collection: 'products',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class Product {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Category',
    required: true,
    index: true,
  })
  category_id: Types.ObjectId;

  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Brand',
    required: true,
    index: true,
  })
  brand_id: Types.ObjectId;

  @Prop({ required: true, maxlength: 255 })
  name: string;

  @Prop({ required: true, unique: true, maxlength: 255 })
  slug: string;

  @Prop()
  description?: string;

  @Prop({ default: 0, min: 0, max: 5 })
  rating_avg: number;

  @Prop({ default: 0, min: 0 })
  sold_count: number; // đã bán

  @Prop({ type: String, enum: UseCase, required: true })
  use_case: UseCase;

  @Prop({ type: String, enum: ProductStatus, default: ProductStatus.ACTIVE })
  status: ProductStatus; // trạng thái sản phẩm, hidden, active

  @Prop({ default: '' })
  image_url: string;

  // 3 field dưới đây do plugin mongoose-delete tạo ra ở backend cũ (soft delete).
  // Ở đây tự khai báo + tự lọc bằng middleware bên dưới, không cần plugin.
  @Prop({ default: false })
  deleted: boolean;

  @Prop({ type: Date })
  deletedAt?: Date;

  @Prop({ type: SchemaTypes.ObjectId }) // lưu _id của người dùng
  deletedBy?: Types.ObjectId;

  created_at: Date;
  updated_at: Date;
}

export type ProductDocument = HydratedDocument<Product>;
export const ProductSchema = SchemaFactory.createForClass(Product);

// Soft delete: mọi câu query (find, findOne, count, update...) tự thêm
// { deleted: { $ne: true } } nếu người gọi KHÔNG tự chỉ định điều kiện `deleted`.
// => sản phẩm đã xoá mềm "biến mất" khỏi API, giống overrideMethods: 'all' của mongoose-delete.
// Lưu ý: aggregate() KHÔNG đi qua middleware này, phải tự thêm điều kiện.
ProductSchema.pre(
  [
    'find',
    'findOne',
    'countDocuments',
    'findOneAndUpdate',
    'updateOne',
    'updateMany',
  ],
  function (this: Query<unknown, unknown>) {
    const filter = this.getFilter();
    if (!('deleted' in filter)) {
      this.where({ deleted: { $ne: true } });
    }
  },
);
