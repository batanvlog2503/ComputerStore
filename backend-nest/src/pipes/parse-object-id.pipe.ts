import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';

// Dùng cho @Param('id', ParseObjectIdPipe): chặn sớm id sai định dạng
// (thay vì để Mongoose ném CastError ở tầng service)
@Injectable()
export class ParseObjectIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isValidObjectId(value)) {
      throw new BadRequestException('Id không hợp lệ');
    }
    return value;
  }
}
// ParseObjectIdPipe kiểm tra tham số id trên URL có đúng định dạng
//  ObjectId của MongoDB hay không, trước khi request vào controller.
