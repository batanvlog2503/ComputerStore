import { IsMongoId, IsNotEmpty } from 'class-validator';

// POST /product-image/add (multipart): product_id + file image_url[]
export class AddProductImagesDto {
  @IsNotEmpty({ message: 'Product Id is required' })
  @IsMongoId({ message: 'Product Id không hợp lệ' })
  product_id: string;
}

// PUT /admin/products/:productId/images/main  { imageId }
export class SetMainImageDto {
  @IsNotEmpty({ message: 'imageId not found' })
  @IsMongoId({ message: 'imageId không hợp lệ' })
  imageId: string;
}
