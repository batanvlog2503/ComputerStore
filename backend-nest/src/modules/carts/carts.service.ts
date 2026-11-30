import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Cart, CartDocument } from '../../schemas/cart.schema.js';
import { CartItem } from '../../schemas/cart-item.schema.js';
import { ProductImage } from '../../schemas/product-image.schema.js';
import { ProductVariant } from '../../schemas/product-variant.schema.js';
import { VariantStatus } from '../product-variants/enums/product-variant.enum.js';
import { UserRole } from '../users/enums/user.enum.js';
import type { AuthUser } from '../auth/auth.interface.js';

// Giỏ hàng: Cart (1 user - 1 giỏ) + CartItem (mỗi dòng 1 variant + số lượng)
@Injectable()
export class CartsService {
  constructor(
    @InjectModel(Cart.name) private readonly cartModel: Model<Cart>,
    @InjectModel(CartItem.name) private readonly cartItemModel: Model<CartItem>,
    @InjectModel(ProductVariant.name)
    private readonly variantModel: Model<ProductVariant>,
    @InjectModel(ProductImage.name)
    private readonly imageModel: Model<ProductImage>,
  ) {}

  // ===== Cart =====

  async getAllCarts() {
    const [carts, total] = await Promise.all([
      this.cartModel.find().populate('user_id', 'username email'),
      this.cartModel.countDocuments(),
    ]);
    return { carts, total };
  }

  async getCartById(id: string) {
    const cart = await this.cartModel
      .findById(id)
      .populate('user_id', 'username email');
    if (!cart) throw new NotFoundException('Cart not found');
    return cart;
  }

  async getCartByUserId(userId: string) {
    const cart = await this.cartModel
      .findOne({ user_id: userId })
      .populate('user_id', '-password');
    if (!cart) throw new NotFoundException('Cart not found');
    return cart;
  }

  // Lấy giỏ của user, chưa có thì tạo (upsert = update hoặc insert trong 1 lệnh)
  async findOrCreateCart(
    userId: Types.ObjectId | string,
  ): Promise<CartDocument> {
    return this.cartModel
      .findOneAndUpdate(
        { user_id: userId },
        { $setOnInsert: { user_id: userId } },
        { upsert: true, returnDocument: 'after' },
      )
      .populate('user_id', '-password') as unknown as Promise<CartDocument>;
  }

  async createCart(userId: string) {
    if (await this.cartModel.exists({ user_id: userId })) {
      throw new BadRequestException('User already has a cart');
    }
    return this.cartModel.create({ user_id: userId });
  }

  async deleteCart(id: string) {
    const cart = await this.cartModel.findByIdAndDelete(id);
    if (!cart) throw new NotFoundException('Cart not found');
    await this.cartItemModel.deleteMany({ cart_id: cart._id });
    return 'Delete cart successfully';
  }

  // Chỉ chủ giỏ (hoặc admin) được xem/sửa giỏ
  async assertCartOwner(cartId: string, user: AuthUser) {
    const cart = await this.cartModel.findById(cartId);
    if (!cart) throw new NotFoundException('Cart not found');
    if (
      user.role !== UserRole.ADMIN &&
      String(cart.user_id) !== String(user._id)
    ) {
      throw new ForbiddenException('Forbidden');
    }
    return cart;
  }

  // ===== CartItem =====

  async getAllCartItems() {
    const [cartItems, total] = await Promise.all([
      this.cartItemModel
        .find()
        .populate('cart_id')
        .populate({ path: 'variant_id', populate: { path: 'product_id' } }),
      this.cartItemModel.countDocuments(),
    ]);
    return { cartItems, total };
  }

  getCartItems(cartId: string) {
    return this.cartItemModel
      .find({ cart_id: cartId })
      .populate({ path: 'variant_id', populate: { path: 'product_id' } });
  }

  // GET /cart/my-cart/all - trả các dòng đã "làm phẳng" cho FE hiển thị
  async getMyCartItems(userId: Types.ObjectId) {
    const cart = await this.findOrCreateCart(userId);

    const items = await this.cartItemModel
      .find({ cart_id: cart._id })
      .populate({ path: 'variant_id', populate: { path: 'product_id' } })
      .lean<any[]>();

    // lấy ảnh chính của các product trong 1 query, rồi tra bằng Map
    const productIds = items
      .map((i) => i.variant_id?.product_id?._id)
      .filter(Boolean);
    const images = await this.imageModel
      .find({ product_id: { $in: productIds }, is_main: true })
      .lean();
    const imageMap = new Map(
      images.map((img) => [String(img.product_id), img.image_url]),
    );

    const formatted = items.map((item) => {
      const variant = item.variant_id;
      const product = variant?.product_id;
      return {
        _id: item._id,
        quantity: item.quantity,
        variant_id: variant?._id,
        sku: variant?.sku,
        config_name: variant?.config_name,
        price: variant?.price,
        discount_price: variant?.discount_price,
        stock: variant?.stock,
        product_id: product?._id,
        product_name: product?.name,
        product_slug: product?.slug,
        image_url: imageMap.get(String(product?._id)) || null,
      };
    });
    return { cart, total: formatted.length, items: formatted };
  }

  // POST /cart-item/add: đã có variant trong giỏ => cộng dồn số lượng
  async addCartItem(
    userId: Types.ObjectId,
    variantId: string,
    quantity: number,
  ) {
    const cart = await this.findOrCreateCart(userId);

    const variant = await this.variantModel.findById(variantId);
    if (!variant) throw new NotFoundException('Variant not found');
    if (variant.status !== VariantStatus.ACTIVE) {
      throw new BadRequestException('Product discontinued !!!');
    }

    const item = await this.cartItemModel.findOne({
      cart_id: cart._id,
      variant_id: variantId,
    });
    const current = item?.quantity ?? 0;
    if (current + quantity > variant.stock)
      throw new BadRequestException('Not enough stock');

    if (item) {
      item.quantity = current + quantity;
      return item.save();
    }
    return this.cartItemModel.create({
      cart_id: cart._id,
      variant_id: variantId,
      quantity,
    });
  }

  async updateQuantity(itemId: string, quantity: number, user: AuthUser) {
    const item = await this.cartItemModel.findById(itemId);
    if (!item) throw new NotFoundException('Cart Item not found');
    await this.assertCartOwner(String(item.cart_id), user);

    const variant = await this.variantModel.findById(item.variant_id);
    if (variant && quantity > variant.stock)
      throw new BadRequestException('Not enough stock');

    item.quantity = quantity;
    return item.save();
  }

  async deleteCartItem(itemId: string, user: AuthUser) {
    const item = await this.cartItemModel.findById(itemId);
    if (!item) throw new NotFoundException('Cart Item not found');
    await this.assertCartOwner(String(item.cart_id), user);
    await item.deleteOne();
    return 'Delete cart item successfully';
  }

  async clearCart(cartId: string, user: AuthUser) {
    await this.assertCartOwner(cartId, user);
    const result = await this.cartItemModel.deleteMany({ cart_id: cartId });
    return { deletedCount: result.deletedCount };
  }

  // Tổng số lượng + tổng tiền (ưu tiên giá khuyến mãi) bằng aggregate
  async getCartSummary(cartId: string) {
    const result = await this.cartItemModel.aggregate([
      { $match: { cart_id: new Types.ObjectId(cartId) } },
      {
        $lookup: {
          from: 'productvariants',
          localField: 'variant_id',
          foreignField: '_id',
          as: 'variant',
        },
      },
      { $unwind: '$variant' },
      {
        $project: {
          quantity: 1,
          price: { $ifNull: ['$variant.discount_price', '$variant.price'] },
        },
      },
      {
        $project: {
          quantity: 1,
          subtotal: { $multiply: ['$quantity', '$price'] },
        },
      },
      {
        $group: {
          _id: null,
          totalQuantity: { $sum: '$quantity' },
          totalPrice: { $sum: '$subtotal' },
        },
      },
    ]);
    return result[0] ?? { totalQuantity: 0, totalPrice: 0 };
  }
}
