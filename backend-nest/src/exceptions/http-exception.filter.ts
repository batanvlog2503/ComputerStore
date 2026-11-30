import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';
import { ApiResponse } from '../common/api-response.js';
import { isDuplicateError } from '../common/utils/db-error.util.js';

// Thay cho middleware errorHandler của Express.
// Service chỉ việc `throw new NotFoundException('...')`, filter này bắt MỌI lỗi
// và trả về đúng format cũ: { success: false, message, errors? }
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Internal Server Error';
    let errors: unknown = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const data = res as Record<string, any>;
        // message của Nest có thể là mảng (vd ParseIntPipe) => lấy phần tử đầu
        message = Array.isArray(data.message)
          ? String(data.message[0])
          : (data.message ?? message);
        errors = data.errors;
      }
    } else if (exception instanceof MongooseError.CastError) {
      // vd: /product/abc  => "abc" không phải ObjectId
      status = HttpStatus.BAD_REQUEST;
      message = `Giá trị không hợp lệ cho trường ${exception.path}`;
    } else if (exception instanceof MongooseError.ValidationError) {
      status = HttpStatus.BAD_REQUEST;
      message =
        Object.values(exception.errors)[0]?.message ?? exception.message;
    } else if (isDuplicateError(exception)) {
      status = HttpStatus.BAD_REQUEST;
      message = 'Dữ liệu đã tồn tại';
    }

    if (status >= 500) {
      // Lỗi không lường trước: PHẢI log để biết nguyên nhân
      this.logger.error(
        `${request.method} ${request.originalUrl}: ${
          exception instanceof Error ? exception.message : String(exception)
        }`,
        exception instanceof Error ? exception.stack : undefined,
      );
      if (exception instanceof Error && !(exception instanceof HttpException)) {
        message = exception.message || message;
      }
    } else {
      // Lỗi 4xx (401/403/404/400...): log mức warn để biết lý do FE bị từ chối
      this.logger.warn(
        `${request.method} ${request.originalUrl} -> ${status}: ${message}`,
      );
    }

    response.status(status).json(ApiResponse.error(message, errors));
  }
}
