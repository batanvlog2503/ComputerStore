import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'brands' })
export class Brand {
  @Prop({ required: true, unique: true, maxlength: 255 })
  name: string;

  @Prop({ required: true, unique: true, maxlength: 255 })
  slug: string;

  // đường dẫn tương đối, vd: /brand/brand1785947476726-lg.jpg
  @Prop({ maxlength: 500 })
  logo_url?: string;
}

export type BrandDocument = HydratedDocument<Brand>;
export const BrandSchema = SchemaFactory.createForClass(Brand);
