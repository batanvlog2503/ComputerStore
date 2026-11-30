import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// POST /question/add  { content }
export class CreateQuestionDto {
  @IsNotEmpty({ message: 'Nội dung câu hỏi không được để trống' })
  @IsString()
  @MaxLength(1000, { message: 'Câu hỏi không được vượt quá 1000 ký tự' })
  content: string;
}

// PATCH /question/admin/:id/reply  { admin_reply }
export class ReplyQuestionDto {
  @IsNotEmpty({ message: 'Nội dung phản hồi không được để trống' })
  @IsString()
  @MaxLength(1000, { message: 'Phản hồi không được vượt quá 1000 ký tự' })
  admin_reply: string;
}
