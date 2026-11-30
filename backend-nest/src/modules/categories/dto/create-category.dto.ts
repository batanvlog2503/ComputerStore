import {
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

// POST /admin/category/add  { name, parent_id? }
export class CreateCategoryDto {
  @IsNotEmpty({ message: 'Name is required' })
  @IsString()
  @MaxLength(255)
  name: string;

  // null / '' => danh mục gốc
  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsMongoId({ message: 'parent_id không hợp lệ' })
  parent_id?: string | null;
}

// PUT /admin/category/update/:id
export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @ValidateIf((_o, v) => v !== null && v !== '')
  @IsMongoId({ message: 'parent_id không hợp lệ' })
  parent_id?: string | null;
}
