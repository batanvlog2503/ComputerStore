import {
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ProductStatus, UseCase } from '../enums/product.enum.js';

// POST /admin/products/add  (multipart/form-data)
//   name, category_id, brand_id, description, status, use_case,
//   mainImageIndex: "0", variants: '[{sku, config_name, specs:{...}, price, ...}]' (chuỗi JSON)
//   images: file[]
export class CreateProductDto {
  @IsNotEmpty({ message: 'Tên sản phẩm không được để trống' })
  @IsString()
  @MaxLength(255)
  name: string;

  @IsNotEmpty({ message: 'Danh mục không được để trống' })
  @IsMongoId({ message: 'Invalid category id' })
  category_id: string;

  @IsNotEmpty({ message: 'Thương hiệu không được để trống' })
  @IsMongoId({ message: 'Invalid brand id' })
  brand_id: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ProductStatus, { message: 'Status must be active or hidden' })
  status?: ProductStatus;

  @IsNotEmpty({ message: 'Vui lòng chọn mục đích sử dụng' })
  @IsEnum(UseCase, { message: 'Mục đích sử dụng không hợp lệ' })
  use_case: UseCase;

  @IsOptional()
  mainImageIndex?: string | number;

  @IsNotEmpty({ message: 'Sản phẩm phải có ít nhất một phiên bản' })
  @IsString({ message: 'Dữ liệu variants không hợp lệ' })
  variants: string;
}

// PUT /admin/products/update/:productId  (JSON)
export class UpdateProductDto {
  @IsNotEmpty({ message: 'Tên sản phẩm không được để trống' })
  @IsString()
  @MaxLength(255)
  name: string;

  @IsNotEmpty({ message: 'Danh mục không được để trống' })
  @IsMongoId({ message: 'Invalid category id' })
  category_id: string;

  @IsNotEmpty({ message: 'Thương hiệu không được để trống' })
  @IsMongoId({ message: 'Invalid brand id' })
  brand_id: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  slug?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(ProductStatus, { message: 'Status must be active or hidden' })
  status?: ProductStatus;

  @IsNotEmpty({ message: 'Vui lòng chọn mục đích sử dụng' })
  @IsEnum(UseCase, { message: 'Mục đích sử dụng không hợp lệ' })
  use_case: UseCase;
}
