import { Type } from 'class-transformer';
import {
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsNotEmptyObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { IsNumeric } from '../../../common/validators/is-numeric.validator.js';
import { UseCase } from '../../products/enums/product.enum.js';
import { StorageType, VariantStatus } from '../enums/product-variant.enum.js';

export class VariantSpecsDto {
  @IsNotEmpty({ message: 'CPU không được để trống' })
  @IsString()
  cpu: string;

  @IsNumeric({ min: 1 }, { message: 'RAM không hợp lệ' })
  ram: number;

  @IsNumeric({ min: 1 }, { message: 'Dung lượng ổ cứng không hợp lệ' })
  storage_capacity: number;

  @IsNotEmpty({ message: 'Loại ổ cứng không được để trống' })
  @IsEnum(StorageType, { message: 'Loại ổ cứng không hợp lệ' })
  storage_type: StorageType;

  @IsNotEmpty({ message: 'GPU không được để trống' })
  @IsString()
  gpu: string;

  @IsNumeric({ min: 0.1 }, { message: 'Kích thước màn hình không hợp lệ' })
  screen_size: number;

  @IsOptional()
  @IsString()
  screen_resolution?: string;
}

// Dùng cho PUT /admin/variants/:variantId và POST /admin/products/:productId/variants
// (FE gửi đầy đủ mọi field của 1 phiên bản)
export class UpsertVariantDto {
  @IsNotEmpty({ message: 'SKU không được để trống' })
  @IsString()
  @MaxLength(100, { message: 'SKU must not exceed 100 characters' })
  sku: string;

  @IsNotEmpty({ message: 'Tên phiên bản không được để trống' })
  @IsString()
  @MaxLength(255)
  config_name: string;

  @IsNotEmptyObject({}, { message: 'Thông số kỹ thuật không được để trống' })
  @ValidateNested()
  @Type(() => VariantSpecsDto)
  specs: VariantSpecsDto;

  @IsNumeric({ min: 1 }, { message: 'Giá bán phải lớn hơn 0' })
  price: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsNumeric({ min: 0 }, { message: 'Giá khuyến mãi không hợp lệ' })
  discount_price?: number | null;

  @IsNumeric(
    { min: 0, int: true },
    { message: 'Số lượng tồn kho không hợp lệ' },
  )
  stock: number;

  @IsOptional()
  @IsEnum(VariantStatus, { message: 'Trạng thái phiên bản không hợp lệ' })
  status?: VariantStatus;
}

// POST /product-variant/add
export class CreateVariantDto {
  @IsNotEmpty({ message: 'Product Id is required' })
  @IsMongoId({ message: 'Invalid Product Id' })
  product_id: string;

  @IsNotEmpty({ message: 'SKU is required' })
  @IsString()
  @MaxLength(100, { message: 'SKU must not exceed 100 characters' })
  sku: string;

  @IsNotEmpty({ message: 'Config name is required' })
  @IsString()
  @MaxLength(255, { message: 'Config name must not exceed 255 characters' })
  config_name: string;

  @IsNotEmptyObject({}, { message: 'Thông số kỹ thuật không được để trống' })
  @ValidateNested()
  @Type(() => VariantSpecsDto)
  specs: VariantSpecsDto;

  @IsNumeric(
    { min: 0 },
    { message: 'Price must be greater than or equal to 0' },
  )
  price: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsNumeric(
    { min: 0 },
    { message: 'Discount price must be greater than or equal to 0' },
  )
  discount_price?: number | null;

  @IsNumeric(
    { min: 0, int: true },
    { message: 'Stock must be greater than or equal to 0' },
  )
  stock: number;

  @IsOptional()
  @IsEnum(VariantStatus, { message: 'Invalid status' })
  status?: VariantStatus;

  @IsOptional()
  @IsEnum(UseCase, { message: 'use_case không hợp lệ' })
  use_case?: UseCase;
}

// PUT /product-variant/update/:id - sửa từng phần
export class PatchVariantDto {
  @IsOptional()
  @IsString()
  @MaxLength(100, { message: 'SKU must not exceed 100 characters' })
  sku?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Config name must not exceed 255 characters' })
  config_name?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => VariantSpecsDto)
  specs?: VariantSpecsDto;

  @IsOptional()
  @IsNumeric(
    { min: 0 },
    { message: 'Price must be greater than or equal to 0' },
  )
  price?: number;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsNumeric(
    { min: 0 },
    { message: 'Discount price must be greater than or equal to 0' },
  )
  discount_price?: number | null;

  @IsOptional()
  @IsNumeric(
    { min: 0, int: true },
    { message: 'Stock must be greater than or equal to 0' },
  )
  stock?: number;

  @IsOptional()
  @IsEnum(VariantStatus, { message: 'Invalid status' })
  status?: VariantStatus;
}
