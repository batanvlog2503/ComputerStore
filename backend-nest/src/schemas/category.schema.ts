import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

// Danh mục cha/con: parent_id = null là danh mục gốc
@Schema({ collection: 'categories' })
export class Category {
  @Prop({
    type: SchemaTypes.ObjectId,
    ref: 'Category',
    default: null,
    index: true,
  })
  parent_id: Types.ObjectId | null;

  @Prop({ required: true, maxlength: 255 })
  name: string;

  @Prop({ required: true, unique: true, maxlength: 255 })
  slug: string;
}

export type CategoryDocument = HydratedDocument<Category>;
export const CategorySchema = SchemaFactory.createForClass(Category);
