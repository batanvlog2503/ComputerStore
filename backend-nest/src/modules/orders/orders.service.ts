import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { ClientSession, Connection } from 'mongoose';
import { Address } from '../../schemas/address.schema.js';
import { Cart } from '../../schemas/cart.schema.js';
import { CartItem } from '../../schemas/cart-item.schema.js';
import { Order } from '../../schemas/order.schema.js';
import { OrderItem } from '../../schemas/order-item.schema.js';
import { Product } from '../../schemas/product.schema.js';
import { ProductImage } from '../../schemas/product-image.schema.js';
import { ProductVariant } from '../../schemas/product-variant.schema.js';
import { User } from '../../schemas/user.schema.js';
import { UserVoucher } from '../../schemas/user-voucher.schema.js';
import { Voucher } from '../../schemas/voucher.schema.js';
import { getPagination } from '../../common/utils/query.util.js';
import { iRegex } from '../../common/utils/regex.util.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { VariantStatus } from '../product-variants/enums/product-variant.enum.js';
import { UserRole } from '../users/enums/user.enum.js';
import {
  UserVoucherStatus,
  VoucherType,
} from '../vouchers/enums/voucher.enum.js';
import {
  assertVoucherUsable,
  calculateDiscount,
} from '../vouchers/voucher-discount.util.js';
import {
  CreateOrderDto,
  CreateOrderItemDto,
  UpdateOrderDto,
} from './dto/order.dto.js';
import {
  OrderStatus,
  PaymentStatus,
  SHIPPING_FEE,
} from './enums/order.enum.js';

// Kiểu cart item sau khi populate variant -> product
type PopulatedCartItem = {
  _id: Types.ObjectId;
  quantity: number;
  variant_id: ProductVariant & {
    _id: Types.ObjectId;
    product_id: Product & { _id: Types.ObjectId };
  };
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(OrderItem.name)
    private readonly orderItemModel: Model<OrderItem>,
    @InjectModel(Cart.name) private readonly cartModel: Model<Cart>,
    @InjectModel(CartItem.name) private readonly cartItemModel: Model<CartItem>,
    @InjectModel(ProductVariant.name)
    private readonly variantModel: Model<ProductVariant>,
    @InjectModel(Product.name) private readonly productModel: Model<Product>,
    @InjectModel(ProductImage.name)
    private readonly imageModel: Model<ProductImage>,
    @InjectModel(Voucher.name) private readonly voucherModel: Model<Voucher>,
    @InjectModel(UserVoucher.name)
    private readonly userVoucherModel: Model<UserVoucher>,
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Address.name) private readonly addressModel: Model<Address>,
  ) {}

  private findByIdPopulated(id: string, session?: ClientSession) {
    return this.orderModel
      .findById(id)
      .populate('user_id', 'username email phone')
      .populate('address_id')
      .session(session ?? null);
  }

  // user thường chỉ xem được đơn của mình, admin xem được tất cả
  private assertOwner(order: { user_id: any }, user: AuthUser) {
    const ownerId = order.user_id?._id ?? order.user_id;
    if (user.role !== UserRole.ADMIN && String(ownerId) !== String(user._id)) {
      throw new ForbiddenException('Bạn không có quyền với đơn hàng này');
    }
  }

  // ===================== TẠO ĐƠN =====================
  // 1. Lấy cart item được chọn (của đúng giỏ user)
  // 2. Kiểm tra tồn kho, tính tiền từ giá trong DB
  // 3. Áp voucher sản phẩm + voucher vận chuyển (nếu có)
  // 4. TRANSACTION: tạo order + order items, đánh dấu voucher đã dùng,
  //    trừ kho (atomic, có điều kiện stock >= quantity), xoá cart item.
  //    Lỗi ở bất kỳ bước nào => rollback toàn bộ.
  async createOrder(userId: Types.ObjectId, dto: CreateOrderDto) {
    const { cart_item_ids, address_id, payment_method, note } = dto;
    const productUvId = dto.product_user_voucher_id || null;
    const shippingUvId = dto.shipping_user_voucher_id || null;

    if (productUvId && shippingUvId && productUvId === shippingUvId) {
      throw new BadRequestException(
        'Không thể dùng cùng một voucher cho cả 2 mục',
      );
    }

    const address = await this.addressModel.findOne({
      _id: address_id,
      user_id: userId,
    });
    if (!address) throw new NotFoundException('Address not found');

    const cart = await this.cartModel.findOne({ user_id: userId });
    if (!cart) throw new NotFoundException('Cart not found');

    const items = await this.cartItemModel
      .find({ _id: { $in: cart_item_ids }, cart_id: cart._id })
      .populate({
        path: 'variant_id',
        populate: { path: 'product_id', select: 'name' },
      })
      .lean<PopulatedCartItem[]>();

    if (!items.length) throw new NotFoundException('Cart items not found');
    if (items.length !== new Set(cart_item_ids).size) {
      throw new BadRequestException('Some cart items are invalid');
    }

    for (const item of items) {
      const variant = item.variant_id;
      if (!variant || !variant.product_id)
        throw new NotFoundException('Variant not found');
      if (variant.status !== VariantStatus.ACTIVE) {
        throw new BadRequestException(`${variant.sku} is discontinued`);
      }
      if (item.quantity > variant.stock) {
        throw new BadRequestException(`${variant.sku} is out of stock`);
      }
    }

    // tiền hàng theo giá gốc, và phần giảm do giá khuyến mãi
    const subtotal = items.reduce(
      (t, i) => t + i.variant_id.price * i.quantity,
      0,
    );
    const productDiscount = items.reduce((t, i) => {
      const price = i.variant_id.price;
      const discountPrice = i.variant_id.discount_price ?? price;
      return t + Math.max(0, price - discountPrice) * i.quantity;
    }, 0);
    const orderTotalForVoucher = subtotal - productDiscount;

    const productVoucher = productUvId
      ? await this.loadUserVoucher(productUvId, userId, VoucherType.PRODUCT)
      : null;
    const shippingVoucher = shippingUvId
      ? await this.loadUserVoucher(shippingUvId, userId, VoucherType.SHIPPING)
      : null;

    let productVoucherDiscount = 0;
    if (productVoucher) {
      assertVoucherUsable(
        productVoucher.voucher,
        orderTotalForVoucher,
        VoucherType.PRODUCT,
      );
      productVoucherDiscount = calculateDiscount(
        productVoucher.voucher,
        orderTotalForVoucher,
      );
    }
    let shippingVoucherDiscount = 0;
    if (shippingVoucher) {
      assertVoucherUsable(
        shippingVoucher.voucher,
        orderTotalForVoucher,
        VoucherType.SHIPPING,
      );
      shippingVoucherDiscount = calculateDiscount(
        shippingVoucher.voucher,
        SHIPPING_FEE,
      );
    }

    const voucherDiscount = productVoucherDiscount + shippingVoucherDiscount;
    const totalAmount = Math.max(
      0,
      orderTotalForVoucher - voucherDiscount + SHIPPING_FEE,
    );

    // ảnh chính để lưu snapshot vào order item
    const productIds = items.map((i) => i.variant_id.product_id._id);
    const images = await this.imageModel.find({
      product_id: { $in: productIds },
      is_main: true,
    });
    const imageMap = new Map(
      images.map((img) => [String(img.product_id), img.image_url]),
    );

    return this.connection.transaction(async (session) => {
      const [order] = await this.orderModel.create(
        [
          {
            user_id: userId,
            address_id,
            order_code: `DH${Date.now()}`,
            subtotal,
            product_discount: productDiscount,
            voucher_discount: voucherDiscount,
            product_user_voucher_id: productVoucher?.userVoucher._id ?? null,
            product_voucher_discount: productVoucherDiscount,
            product_voucher_code: productVoucher?.voucher.code ?? null,
            shipping_user_voucher_id: shippingVoucher?.userVoucher._id ?? null,
            shipping_voucher_discount: shippingVoucherDiscount,
            shipping_voucher_code: shippingVoucher?.voucher.code ?? null,
            shipping_fee: SHIPPING_FEE,
            total_amount: totalAmount,
            payment_method,
            payment_status: PaymentStatus.PENDING,
            status: OrderStatus.PENDING,
            note: note || null,
          },
        ],
        { session },
      );

      // snapshot: copy tên, ảnh, sku, giá tại thời điểm mua
      await this.orderItemModel.insertMany(
        items.map((item) => {
          const variant = item.variant_id;
          const product = variant.product_id;
          const finalPrice = variant.discount_price ?? variant.price;
          return {
            order_id: order._id,
            product_id: product._id,
            variant_id: variant._id,
            product_name: product.name,
            product_image: imageMap.get(String(product._id)) ?? null,
            sku: variant.sku,
            config_name: variant.config_name || null,
            price: variant.price,
            discount_price: variant.discount_price ?? null,
            quantity: item.quantity,
            subtotal: finalPrice * item.quantity,
          };
        }),
        { session },
      );

      // đánh dấu voucher đã dùng (điều kiện status = available => không dùng 2 lần)
      for (const uv of [productVoucher, shippingVoucher]) {
        if (!uv) continue;
        const res = await this.userVoucherModel.updateOne(
          { _id: uv.userVoucher._id, status: UserVoucherStatus.AVAILABLE },
          { status: UserVoucherStatus.USED, used_at: new Date() },
          { session },
        );
        if (res.modifiedCount !== 1)
          throw new BadRequestException('Voucher đã được sử dụng');
      }

      // trừ kho ATOMIC: chỉ trừ khi stock >= quantity (tránh bán âm kho khi 2 người mua cùng lúc)
      for (const item of items) {
        const res = await this.variantModel.updateOne(
          {
            _id: item.variant_id._id,
            status: VariantStatus.ACTIVE,
            stock: { $gte: item.quantity },
          },
          { $inc: { stock: -item.quantity } },
          { session },
        );
        if (res.modifiedCount !== 1) {
          throw new BadRequestException(
            `${item.variant_id.sku} is out of stock`,
          );
        }
      }

      await this.cartItemModel.deleteMany(
        { _id: { $in: cart_item_ids } },
        { session },
      );
      return order;
    });
  }

  private async loadUserVoucher(
    userVoucherId: string,
    userId: Types.ObjectId,
    type: VoucherType,
  ) {
    const label =
      type === VoucherType.SHIPPING ? 'vận chuyển' : 'giảm giá sản phẩm';
    const userVoucher = await this.userVoucherModel.findOne({
      _id: userVoucherId,
      user_id: userId,
    });
    if (!userVoucher)
      throw new BadRequestException(`Voucher ${label} không hợp lệ`);
    if (userVoucher.status !== UserVoucherStatus.AVAILABLE) {
      throw new BadRequestException(`Voucher ${label} đã được sử dụng`);
    }
    const voucher = await this.voucherModel.findById(userVoucher.voucher_id);
    if (!voucher) throw new NotFoundException('Voucher không tồn tại');
    return { userVoucher, voucher };
  }

  // ===================== XEM ĐƠN =====================

  // GET /admin/orders?search=&status=&payment=&fromDate=&toDate=&page=&limit=
  async getAllOrders(query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 10);
    const filter: Record<string, any> = {};

    if (query.status && query.status !== 'all') filter.status = query.status;
    if (query.payment && query.payment !== 'all')
      filter.payment_method = query.payment;
    if (query.fromDate) filter.created_at = { $gte: new Date(query.fromDate) };
    if (query.toDate) {
      const toDate = new Date(query.toDate);
      toDate.setHours(23, 59, 59, 999);
      filter.created_at = { ...filter.created_at, $lte: toDate };
    }

    // tìm theo mã đơn HOẶC theo username/email/phone của khách
    if (query.search?.trim()) {
      const keyword = query.search.trim();
      const users = await this.userModel
        .find({
          $or: [
            { username: iRegex(keyword) },
            { email: iRegex(keyword) },
            { phone: iRegex(keyword) },
          ],
        })
        .select('_id');
      filter.$or = [
        { order_code: iRegex(keyword) },
        { user_id: { $in: users.map((u) => u._id) } },
      ];
    }

    const [orders, total, stats] = await Promise.all([
      this.orderModel
        .find(filter)
        .populate('user_id', 'username email phone')
        .populate('address_id')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.orderModel.countDocuments(filter),
      this.getOrderStats(),
    ]);
    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      stats,
      orders,
    };
  }

  // Đếm số đơn theo từng trạng thái bằng $group
  private async getOrderStats() {
    const result = await this.orderModel.aggregate<{
      _id: string;
      count: number;
    }>([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    const stats: Record<string, number> = {
      total: 0,
      pending: 0,
      shipping: 0,
      completed: 0,
      cancelled: 0,
    };
    for (const item of result) {
      stats[item._id] = item.count;
      stats.total += item.count;
    }
    return stats;
  }

  // GET /order/my-orders?status=&search=&page=&limit=
  async getMyOrders(userId: Types.ObjectId, query: Record<string, any>) {
    const { page, limit, skip } = getPagination(query, 4);
    const filter: Record<string, any> = { user_id: userId };
    if (query.status && query.status !== 'all') filter.status = query.status;
    if (query.search) filter.order_code = iRegex(query.search);

    const [orders, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user_id', 'username email')
        .populate('address_id')
        .lean(),
      this.orderModel.countDocuments(filter),
    ]);

    // lấy item của cả trang đơn trong 1 query rồi gom theo order_id
    const allItems = await this.orderItemModel
      .find({ order_id: { $in: orders.map((o) => o._id) } })
      .lean();
    const itemsByOrder = new Map<string, typeof allItems>();
    for (const item of allItems) {
      const key = String(item.order_id);
      if (!itemsByOrder.has(key)) itemsByOrder.set(key, []);
      itemsByOrder.get(key)!.push(item);
    }

    return {
      orders: orders.map((o) => ({
        ...o,
        items: itemsByOrder.get(String(o._id)) ?? [],
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // GET /order/:id - trang thanh toán QR cũng poll route này để xem payment_status
  async getOrderById(id: string, user: AuthUser) {
    const order = await this.findByIdPopulated(id);
    if (!order) throw new NotFoundException('Order not found');
    this.assertOwner(order, user);

    const items = await this.orderItemModel
      .find({ order_id: id })
      .populate('product_id', 'name')
      .populate('variant_id');
    return { ...order.toObject(), items };
  }

  async getByOrderCode(code: string, user: AuthUser) {
    const order = await this.orderModel.findOne({ order_code: code });
    if (!order) throw new NotFoundException('Order not found');
    this.assertOwner(order, user);
    return order;
  }

  // ===================== ĐỔI TRẠNG THÁI =====================

  // User tự huỷ: chỉ khi đơn còn "pending"; trả lại kho trong transaction
  async cancelOrder(id: string, user: AuthUser) {
    await this.connection.transaction(async (session) => {
      const order = await this.orderModel.findById(id).session(session);
      if (!order) throw new NotFoundException('Order not found');
      this.assertOwner(order, user);
      if (order.status !== OrderStatus.PENDING) {
        throw new BadRequestException('Chỉ có thể hủy đơn đang chờ xác nhận');
      }
      await this.restock(order._id, session);
      order.status = OrderStatus.CANCELLED;
      order.cancelled_at = new Date();
      await order.save({ session });
    });
    return 'Hủy đơn hàng thành công';
  }

  // Admin đổi trạng thái:
  // - đơn completed/cancelled là trạng thái cuối, không đổi nữa
  // - sang completed: cộng sold_count cho sản phẩm
  // - sang cancelled: trả lại tồn kho
  async updateOrderStatus(id: string, status: OrderStatus) {
    return this.connection.transaction(async (session) => {
      const order = await this.orderModel.findById(id).session(session);
      if (!order) throw new NotFoundException('Order not found');

      const oldStatus = order.status;
      if (oldStatus === status) return order;
      if (oldStatus === OrderStatus.COMPLETED) {
        throw new BadRequestException(
          'Đơn hàng đã hoàn thành không thể thay đổi trạng thái',
        );
      }
      if (oldStatus === OrderStatus.CANCELLED) {
        throw new BadRequestException(
          'Đơn hàng đã hủy không thể thay đổi trạng thái',
        );
      }

      const update: Partial<Order> = {
        status,
        completed_at: null,
        cancelled_at: null,
      };

      if (status === OrderStatus.COMPLETED) {
        update.completed_at = new Date();
        const items = await this.orderItemModel
          .find({ order_id: order._id })
          .session(session);
        for (const item of items) {
          await this.productModel.updateOne(
            { _id: item.product_id, deleted: { $in: [true, false, null] } }, // kể cả sp đã xoá mềm
            { $inc: { sold_count: item.quantity } },
            { session },
          );
        }
      }
      if (status === OrderStatus.CANCELLED) {
        update.cancelled_at = new Date();
        await this.restock(order._id, session);
      }

      return this.orderModel.findByIdAndUpdate(id, update, {
        returnDocument: 'after',
        runValidators: true,
        session,
      });
    });
  }

  private async restock(orderId: Types.ObjectId, session: ClientSession) {
    const items = await this.orderItemModel
      .find({ order_id: orderId })
      .session(session);
    for (const item of items) {
      await this.variantModel.updateOne(
        { _id: item.variant_id },
        { $inc: { stock: item.quantity } },
        { session },
      );
    }
  }

  async updateOrder(id: string, dto: UpdateOrderDto) {
    const order = await this.orderModel.findByIdAndUpdate(
      id,
      {
        $set: {
          ...(dto.note !== undefined && { note: dto.note }),
          ...(dto.address_id && { address_id: dto.address_id }),
        },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async deleteOrder(id: string) {
    const order = await this.orderModel.findByIdAndDelete(id);
    if (!order) throw new NotFoundException('Order not found');
    await this.orderItemModel.deleteMany({ order_id: order._id });
    return 'Delete order successfully';
  }

  // Admin xác nhận đã nhận tiền thủ công (vd COD). Thanh toán chuyển khoản
  // được xác nhận tự động qua webhook SePay, KHÔNG tin FE báo "đã trả".
  async markPaid(id: string) {
    const order = await this.orderModel.findById(id);
    if (!order) throw new NotFoundException('Order not found');
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Cancelled order cannot be paid');
    }
    if (order.payment_status === PaymentStatus.PAID) {
      throw new BadRequestException('Order already paid');
    }
    order.payment_status = PaymentStatus.PAID;
    order.paid_at = new Date();
    return order.save();
  }

  // ===================== ORDER ITEMS =====================

  async getOrderItems(orderId: string, user: AuthUser) {
    const order = await this.orderModel.findById(orderId);
    if (!order) throw new NotFoundException('Order not found');
    this.assertOwner(order, user);
    return this.orderItemModel.find({ order_id: orderId }).lean();
  }

  async getAllOrderItems() {
    const [items, total] = await Promise.all([
      this.orderItemModel
        .find()
        .populate('order_id', 'order_code')
        .populate('product_id', 'name')
        .populate('variant_id', 'config_name price'),
      this.orderItemModel.countDocuments(),
    ]);
    return { items, total };
  }

  async getOrderItemById(id: string, user: AuthUser) {
    const item = await this.orderItemModel
      .findById(id)
      .populate('order_id', 'order_code user_id')
      .populate('product_id', 'name')
      .populate('variant_id', 'config_name price');
    if (!item) throw new NotFoundException('Order Item not found');
    this.assertOwner(item.order_id as unknown as { user_id: unknown }, user);
    return item;
  }

  async createOrderItem(dto: CreateOrderItemDto) {
    if (!(await this.orderModel.exists({ _id: dto.order_id }))) {
      throw new NotFoundException('Order not found');
    }
    const variant = await this.variantModel
      .findById(dto.variant_id)
      .populate('product_id', 'name');
    if (!variant) throw new NotFoundException('Variant not found');
    const product = variant.product_id as unknown as {
      _id: Types.ObjectId;
      name: string;
    } | null;
    if (!product || String(product._id) !== String(dto.product_id)) {
      throw new BadRequestException('Variant does not belong to this product');
    }
    const finalPrice = variant.discount_price ?? variant.price;
    return this.orderItemModel.create({
      order_id: dto.order_id,
      product_id: dto.product_id,
      variant_id: dto.variant_id,
      product_name: product.name,
      sku: variant.sku,
      config_name: variant.config_name,
      price: variant.price,
      discount_price: variant.discount_price,
      quantity: dto.quantity,
      subtotal: finalPrice * dto.quantity,
    });
  }

  async updateOrderItem(id: string, quantity?: number) {
    const item = await this.orderItemModel.findById(id);
    if (!item) throw new NotFoundException('Order Item not found');
    if (quantity !== undefined) {
      item.quantity = quantity;
      item.subtotal = (item.discount_price ?? item.price) * quantity;
    }
    return item.save();
  }

  async deleteOrderItem(id: string) {
    const item = await this.orderItemModel.findByIdAndDelete(id);
    if (!item) throw new NotFoundException('Order Item not found');
    return 'Delete Order Item successfully';
  }
}
