import {
  ArgumentMetadata,
  BadRequestException,
  Injectable,
  PipeTransform,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, ValidationError } from 'class-validator';

// Giống pipe tự viết của kickoff-store:
// - validate body/query theo DTO (class-validator)
// - KHÔNG transform, trả lại `value` gốc => service nhận đúng dữ liệu FE gửi
// Khác: message = lỗi đầu tiên (FE đang hiện toast bằng res.data.message)
@Injectable()
export class ValidationPipe implements PipeTransform<any> {
  async transform(value: any, { metatype }: ArgumentMetadata) {
    if (!metatype || !this.toValidate(metatype)) {
      return value;
    }
    const object = plainToInstance(metatype, value ?? {});
    const errors = await validate(object);

    if (errors.length > 0) {
      const formatted = this.formatErrors(errors);
      const firstMessage =
        Object.values(formatted)[0]?.[0] ?? 'Dữ liệu không hợp lệ';
      throw new BadRequestException({
        message: firstMessage,
        errors: formatted,
      });
    }
    return value;
  }

  private toValidate(metatype: Function): boolean {
    const types: Function[] = [String, Boolean, Number, Array, Object];
    return !types.includes(metatype);
  }

  // { email: ['Email không hợp lệ'], password: ['...'] }
  private formatErrors(errors: ValidationError[], parent = '') {
    const result: Record<string, string[]> = {};
    for (const error of errors) {
      const key = parent ? `${parent}.${error.property}` : error.property;
      if (error.constraints) {
        result[key] = Object.values(error.constraints);
      }
      if (error.children?.length) {
        Object.assign(result, this.formatErrors(error.children, key));
      }
    }
    return result;
  }
}
