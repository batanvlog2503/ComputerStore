import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MODELS } from '../../schemas/index.js';
import {
  OrderItemsController,
  OrdersAdminController,
  OrdersController,
} from './orders.controller.js';
import { OrdersService } from './orders.service.js';

// Order + OrderItem chung 1 module. Tạo đơn đụng tới nhiều bảng nên
// inject nhiều Model (cart, variant, voucher...).
@Module({
  imports: [
    MongooseModule.forFeature([
      MODELS.Order,
      MODELS.OrderItem,
      MODELS.Cart,
      MODELS.CartItem,
      MODELS.ProductVariant,
      MODELS.Product,
      MODELS.ProductImage,
      MODELS.Voucher,
      MODELS.UserVoucher,
      MODELS.User,
      MODELS.Address,
    ]),
  ],
  controllers: [OrdersController, OrdersAdminController, OrderItemsController],
  providers: [OrdersService],
})
export class OrdersModule {}
