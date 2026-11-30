import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { UserRole, UserStatus } from '../modules/users/enums/user.enum.js';

// @Schema() + @Prop() = new mongoose.Schema({...}) bên Express.
// collection 'users' trùng với collection backend cũ đang dùng => dùng lại dữ liệu cũ.
@Schema({
  collection: 'users',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class User {
  @Prop({ required: true, unique: true, trim: true, maxlength: 50 })
  username: string;

  @Prop({
    required: true,
    unique: true,
    trim: true,
    lowercase: true,
    maxlength: 255,
  })
  email: string;

  // sparse: cho phép nhiều user KHÔNG có phone mà không vi phạm unique
  @Prop({ unique: true, sparse: true, trim: true, maxlength: 20 })
  phone?: string;

  @Prop({ required: true })
  password: string;

  @Prop({
    type: String,
    enum: UserRole,
    default: UserRole.USER,
    required: true,
  })
  role: UserRole;

  @Prop({ type: String, default: '1' })
  is_verified: string;

  @Prop({
    type: String,
    enum: UserStatus,
    default: UserStatus.ACTIVE,
    required: true,
  })
  status: UserStatus;

  created_at: Date;
  updated_at: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
