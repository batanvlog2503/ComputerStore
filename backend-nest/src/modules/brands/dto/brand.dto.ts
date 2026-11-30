import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

// multipart/form-data: name + file logo_url
export class CreateBrandDto {
  @IsNotEmpty({ message: 'Brand name is required' })
  @IsString()
  @MaxLength(255, { message: 'Brand name must not exceed 255 characters' })
  name: string;
}

export class UpdateBrandDto {
  @IsOptional()
  @IsString()
  @MaxLength(255, { message: 'Brand name must not exceed 255 characters' })
  name?: string;
}
