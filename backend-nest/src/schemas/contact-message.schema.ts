import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { ContactStatus } from '../modules/contact-messages/enums/contact-message.enum.js';

@Schema({
  collection: 'contactmessages',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class ContactMessage {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', default: null })
  user_id: Types.ObjectId | null;

  @Prop({ required: true, trim: true, maxlength: 100 })
  name: string;

  @Prop({ required: true, trim: true, lowercase: true, maxlength: 150 })
  email: string;

  @Prop({ type: String, trim: true, maxlength: 20, default: null })
  phone: string | null;

  @Prop({ required: true, trim: true, maxlength: 2000 })
  message: string;

  @Prop({ type: String, enum: ContactStatus, default: ContactStatus.PENDING })
  status: ContactStatus;

  @Prop({ type: Date, default: null })
  replied_at: Date | null;
}

export type ContactMessageDocument = HydratedDocument<ContactMessage>;
export const ContactMessageSchema =
  SchemaFactory.createForClass(ContactMessage);
