import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Product } from '../../schemas/product.schema.js';
import { ProductVariant } from '../../schemas/product-variant.schema.js';
import { Review } from '../../schemas/review.schema.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UserRole } from '../users/enums/user.enum.js';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto.js';

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private readonly reviewModel: Model<Review>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(ProductVariant.name)
    private readonly variantModel: Model<ProductVariant>,
  ) {}

  async getAll() {
    const [reviews, total] = await Promise.all([
      this.reviewModel.find(),
      this.reviewModel.countDocuments(),
    ]);
    return { total, reviews };
  }

  async getById(id: string) {
    const review = await this.reviewModel
      .findById(id)
      .populate('product_id', 'name')
      .populate('variant_id')
      .populate('user_id', 'username');
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }

  async getByProduct(productId: string) {
    const reviews = await this.reviewModel
      .find({ product_id: productId })
      .populate('user_id', 'username')
      .populate('variant_id')
      .sort({ created_at: -1 });
    return { total: reviews.length, reviews };
  }

  async create(userId: Types.ObjectId, dto: CreateReviewDto) {
    const variant = await this.variantModel.findOne({
      _id: dto.variant_id,
      product_id: dto.product_id,
    });
    if (!variant) throw new NotFoundException('Variant not found');
    if (
      await this.reviewModel.exists({
        user_id: userId,
        variant_id: dto.variant_id,
      })
    ) {
      throw new BadRequestException(
        'You already reviewed this product variant',
      );
    }
    const review = await this.reviewModel.create({ ...dto, user_id: userId });
    await this.recalculateRating(review.product_id);
    return review;
  }

  async update(id: string, dto: UpdateReviewDto, user: AuthUser) {
    const review = await this.findOwned(id, user);
    if (dto.rating !== undefined) review.rating = dto.rating;
    if (dto.comment !== undefined) review.comment = dto.comment;
    await review.save();
    await this.recalculateRating(review.product_id);
    return review;
  }

  async delete(id: string, user: AuthUser) {
    const review = await this.findOwned(id, user);
    await review.deleteOne();
    await this.recalculateRating(review.product_id);
    return 'Delete review successfully';
  }

  private async findOwned(id: string, user: AuthUser) {
    const review = await this.reviewModel.findById(id);
    if (!review) throw new NotFoundException('Review not found');
    if (
      user.role !== UserRole.ADMIN &&
      String(review.user_id) !== String(user._id)
    ) {
      throw new ForbiddenException('Bạn không có quyền với đánh giá này');
    }
    return review;
  }

  // Cập nhật Product.rating_avg = trung bình rating (backend cũ chưa làm phần này)
  private async recalculateRating(productId: Types.ObjectId) {
    const [result] = await this.reviewModel.aggregate<{ avg: number }>([
      { $match: { product_id: productId } },
      { $group: { _id: null, avg: { $avg: '$rating' } } },
    ]);
    await this.productModel.updateOne(
      { _id: productId },
      { rating_avg: result ? Math.round(result.avg * 10) / 10 : 0 },
    );
  }
}
