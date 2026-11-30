import { IsInt, IsMongoId, IsNotEmpty, Min } from 'class-validator';

// POST /cart-item/add  { variant_id, quantity }
export class AddCartItemDto {
  @IsNotEmpty({ message: 'variant_id is required' })
  @IsMongoId({ message: 'variant_id không hợp lệ' })
  variant_id: string;

  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(1, { message: 'Quantity greater than 0' })
  quantity: number;
}

// PUT /cart-item/update/:id  { quantity }
export class UpdateCartItemDto {
  @IsInt({ message: 'Số lượng phải là số nguyên' })
  @Min(1, { message: 'Quantity greater than 0' })
  quantity: number;
}

// POST /cart/add  { user_id }  (admin)
export class CreateCartDto {
  @IsNotEmpty({ message: 'user_id is required' })
  @IsMongoId({ message: 'user_id không hợp lệ' })
  user_id: string;
}
