import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { QuestionStatus } from '../modules/questions/enums/question.enum.js';

@Schema({
  collection: 'questions',
  timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' },
})
export class Question {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user_id: Types.ObjectId;

  @Prop({ required: true, trim: true, maxlength: 1000 })
  content: string;

  // pending -> (admin trả lời) approved | hidden
  @Prop({ type: String, enum: QuestionStatus, default: QuestionStatus.PENDING })
  status: QuestionStatus; // admin trả lời thì approved mặc dịnh là peding

  @Prop({ type: String, trim: true, default: null, maxlength: 1000 })
  admin_reply: string | null;

  @Prop({ type: Date, default: null })
  replied_at: Date | null;
}

export type QuestionDocument = HydratedDocument<Question>;
export const QuestionSchema = SchemaFactory.createForClass(Question);
