import { ApiResponseKey } from '../enums/api-response-key.enum.js';

// Giống kickoff-store: mọi controller trả response qua class ApiResponse,
// không tự viết object { ... } bằng tay ở từng chỗ.
//
// Khác kickoff-store ở "hình dạng" body: FE React của PC Store đang đọc
//   { success, message, <tên-key>: data }   (vd: res.data.products, res.data.order)
// nên ApiResponse.ok() "trải" (spread) payload ra cùng cấp với success/message
// thay vì bọc trong { data }. Nhờ vậy FE không phải sửa dòng nào.
export type TApiResponse<T extends object = object> = {
  [ApiResponseKey.SUCCESS]: boolean;
  [ApiResponseKey.MESSAGE]?: string;
  [ApiResponseKey.ERRORS]?: unknown;
} & T;

export class ApiResponse {
  // ApiResponse.ok({ products, total }, 'Lấy sản phẩm thành công')
  //   => { success: true, message: '...', products: [...], total: 10 }
  static ok<T extends object>(payload: T, message?: string): TApiResponse<T> {
    return {
      [ApiResponseKey.SUCCESS]: true,
      ...(message !== undefined && { [ApiResponseKey.MESSAGE]: message }),
      ...payload,
    } as TApiResponse<T>;
  }

  // Chỉ trả message (vd: xoá thành công)
  static message(message: string): TApiResponse {
    return {
      [ApiResponseKey.SUCCESS]: true,
      [ApiResponseKey.MESSAGE]: message,
    };
  }

  // Dùng trong AllExceptionsFilter và ValidationPipe
  static error(message: string, errors?: unknown): TApiResponse {
    return {
      [ApiResponseKey.SUCCESS]: false,
      [ApiResponseKey.MESSAGE]: message,
      ...(errors !== undefined &&
        errors !== null && { [ApiResponseKey.ERRORS]: errors }),
    };
  }
}
