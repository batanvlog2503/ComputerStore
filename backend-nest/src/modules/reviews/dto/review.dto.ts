import {
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

// POST /review/add  (user_id lấy từ token, không lấy từ body)
export class CreateReviewDto {
  @IsNotEmpty({ message: 'Product id is required' })
  @IsMongoId({ message: 'Product id is invalid' })
  product_id: string;

  @IsNotEmpty({ message: 'Variant id is required' })
  @IsMongoId({ message: 'Variant id is invalid' })
  variant_id: string;

  @IsInt({ message: 'Rating must be between 1 and 5' })
  @Min(1, { message: 'Rating must be between 1 and 5' })
  @Max(5, { message: 'Rating must be between 1 and 5' })
  rating: number;

  @IsOptional()
  @IsString({ message: 'Comment must be a string' })
  @MaxLength(1000, { message: 'Comment must not exceed 1000 characters' })
  comment?: string;
}

export class UpdateReviewDto {
  @IsOptional()
  @IsInt({ message: 'Rating must be between 1 and 5' })
  @Min(1, { message: 'Rating must be between 1 and 5' })
  @Max(5, { message: 'Rating must be between 1 and 5' })
  rating?: number;

  @IsOptional()
  @IsString({ message: 'Comment must be a string' })
  @MaxLength(1000, { message: 'Comment must not exceed 1000 characters' })
  comment?: string;
}
