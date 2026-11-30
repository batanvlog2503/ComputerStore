import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product } from '../../schemas/product.schema.js';
import { Wishlist } from '../../schemas/wishlist.schema.js';

@Injectable()
export class WishlistsService {
  constructor(
    @InjectModel(Wishlist.name) private readonly wishlistModel: Model<Wishlist>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
  ) {}

  async add(userId: Types.ObjectId, productId: string) {
    if (!(await this.productModel.exists({ _id: productId }))) {
      throw new NotFoundException('Product not found');
    }
    if (
      await this.wishlistModel.exists({
        user_id: userId,
        product_id: productId,
      })
    ) {
      throw new BadRequestException('Sản phẩm đã có trong danh sách yêu thích');
    }
    return this.wishlistModel.create({
      user_id: userId,
      product_id: productId,
    });
  }

  async remove(userId: Types.ObjectId, productId: string) {
    const result = await this.wishlistModel.deleteOne({
      user_id: userId,
      product_id: productId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundException('Không tìm thấy sản phẩm yêu thích');
    }
  }

  async isWishlisted(userId: Types.ObjectId | undefined, productId: string) {
    if (!userId) return false;
    return Boolean(
      await this.wishlistModel.exists({
        user_id: userId,
        product_id: productId,
      }),
    );
  }

  getAll(userId: Types.ObjectId) {
    return this.wishlistModel
      .find({ user_id: userId })
      .populate('product_id')
      .sort({ createdAt: -1 });
  }
}
