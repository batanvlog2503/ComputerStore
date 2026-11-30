// Gom tất cả schema để module nào cần thì import từ 1 chỗ.
// MongooseModule.forFeature([MODELS.User, MODELS.Cart]) trong từng module.
import { Address, AddressSchema } from './address.schema.js';
import { Brand, BrandSchema } from './brand.schema.js';
import { Cart, CartSchema } from './cart.schema.js';
import { CartItem, CartItemSchema } from './cart-item.schema.js';
import { Category, CategorySchema } from './category.schema.js';
import {
  ContactMessage,
  ContactMessageSchema,
} from './contact-message.schema.js';
import { Order, OrderSchema } from './order.schema.js';
import { OrderItem, OrderItemSchema } from './order-item.schema.js';
import { Product, ProductSchema } from './product.schema.js';
import { ProductImage, ProductImageSchema } from './product-image.schema.js';
import {
  ProductVariant,
  ProductVariantSchema,
} from './product-variant.schema.js';
import { Question, QuestionSchema } from './question.schema.js';
import { RefreshToken, RefreshTokenSchema } from './refresh-token.schema.js';
import { Review, ReviewSchema } from './review.schema.js';
import { User, UserSchema } from './user.schema.js';
import { UserVoucher, UserVoucherSchema } from './user-voucher.schema.js';
import { Voucher, VoucherSchema } from './voucher.schema.js';
import { Wishlist, WishlistSchema } from './wishlist.schema.js';


// name phải trùng tên model cũ ('User', 'ProductVariant'...) vì populate/ref dùng tên này
// MODELS là một object gom tất cả các Mongoose Schema của Project vào một chỗ 
// orders.module.ts
// dùng để forFeature() ở main.ts 
// MongooseModule.forFeature([MODELS.Order, MODELS.OrderItem, MODELS.Cart, ...])
export const MODELS = {
  
  Address: { name: Address.name, schema: AddressSchema },
  Brand: { name: Brand.name, schema: BrandSchema },
  Cart: { name: Cart.name, schema: CartSchema },
  CartItem: { name: CartItem.name, schema: CartItemSchema },
  Category: { name: Category.name, schema: CategorySchema },
  ContactMessage: { name: ContactMessage.name, schema: ContactMessageSchema },
  Order: { name: Order.name, schema: OrderSchema },
  OrderItem: { name: OrderItem.name, schema: OrderItemSchema },
  Product: { name: Product.name, schema: ProductSchema },
  ProductImage: { name: ProductImage.name, schema: ProductImageSchema },
  ProductVariant: { name: ProductVariant.name, schema: ProductVariantSchema },
  Question: { name: Question.name, schema: QuestionSchema },
  RefreshToken: { name: RefreshToken.name, schema: RefreshTokenSchema },
  Review: { name: Review.name, schema: ReviewSchema },
  User: { name: User.name, schema: UserSchema },
  UserVoucher: { name: UserVoucher.name, schema: UserVoucherSchema },
  Voucher: { name: Voucher.name, schema: VoucherSchema },
  Wishlist: { name: Wishlist.name, schema: WishlistSchema },
};
