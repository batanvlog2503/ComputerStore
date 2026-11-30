import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

// Lưu refresh token đang còn hiệu lực. Logout/refresh sẽ xoá bản ghi.
@Schema({ collection: 'refreshtokens', timestamps: true })
export class RefreshToken {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User' })
  user_id: Types.ObjectId;

  @Prop({ required: true })
  refreshToken: string;
}

export type RefreshTokenDocument = HydratedDocument<RefreshToken>;
export const RefreshTokenSchema = SchemaFactory.createForClass(RefreshToken);
