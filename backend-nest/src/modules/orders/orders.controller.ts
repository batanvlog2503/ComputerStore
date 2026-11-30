import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UserRole } from '../users/enums/user.enum.js';
import {
  CreateOrderDto,
  CreateOrderItemDto,
  UpdateOrderDto,
  UpdateOrderItemDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';
import { OrdersService } from './orders.service.js';

// Express: routes/order.js (mount tại /order)
// FE dùng: my-orders, :id, :id/cancel, add.
// Các route sửa trạng thái/thanh toán ở backend cũ cho role "user" gọi
// (user tự đánh dấu đã trả tiền được!) => ở đây chỉ admin được gọi.
@Controller('order')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('my-orders')
  @Roles(UserRole.USER)
  async getMyOrders(
    @CurrentUser() user: AuthUser,
    @Query() query: Record<string, any>,
  ) {
    const result = await this.ordersService.getMyOrders(user._id, query);
    return ApiResponse.ok(result, 'Get all my orders successfully');
  }

  @Get('all')
  @Roles(UserRole.ADMIN)
  async getAll(@Query() query: Record<string, any>) {
    const result = await this.ordersService.getAllOrders(query);
    return ApiResponse.ok(result, 'Get all orders successfully');
  }

  @Get('code/:code')
  async getByCode(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    const order = await this.ordersService.getByOrderCode(code, user);
    return ApiResponse.ok({ order }, 'get Order By order code');
  }

  @Get(':id')
  async getById(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const order = await this.ordersService.getOrderById(id, user);
    return ApiResponse.ok({ order }, 'get Order by id successfully !!!');
  }

  @Post('add')
  @Roles(UserRole.USER)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrderDto) {
    const order = await this.ordersService.createOrder(user._id, dto);
    return ApiResponse.ok({ order }, 'Create order successfully');
  }

  // 2 URL cùng 1 hành động (backend cũ có cả 2)
  @Patch([':id/cancel', 'cancel/:id'])
  @Roles(UserRole.USER)
  async cancel(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const message = await this.ordersService.cancelOrder(id, user);
    return ApiResponse.ok({ order: { message } }, 'Cancel order successfully');
  }

  @Patch(['update/:id/status', 'status/:id'])
  @Roles(UserRole.ADMIN)
  async updateStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const order = await this.ordersService.updateOrderStatus(id, dto.status);
    return ApiResponse.ok({ order }, 'Update order status successfully');
  }

  @Put('update/:id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOrderDto,
  ) {
    const order = await this.ordersService.updateOrder(id, dto);
    return ApiResponse.ok({ order }, 'Update order successfully');
  }

  @Delete('delete/:id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.ordersService.deleteOrder(id));
  }

  @Patch('payment/:id')
  @Roles(UserRole.ADMIN)
  async markPaid(@Param('id', ParseObjectIdPipe) id: string) {
    const order = await this.ordersService.markPaid(id);
    return ApiResponse.ok({ order }, 'Update payment successfully');
  }
}

// /admin/orders... trong routes/admin.js
@Controller('admin/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class OrdersAdminController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  async getAll(@Query() query: Record<string, any>) {
    const result = await this.ordersService.getAllOrders(query);
    return ApiResponse.ok(result, 'Get all orders successfully');
  }

  @Get(':id/items')
  async getItems(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const items = await this.ordersService.getOrderItems(id, user);
    return ApiResponse.ok(
      { total: items.length, items },
      'Get all order items successfully',
    );
  }

  @Patch(':id/status')
  async updateStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    const order = await this.ordersService.updateOrderStatus(id, dto.status);
    return ApiResponse.ok({ order }, 'Update order status successfully');
  }
}

// Express: routes/orderItem.js (mount tại /order-item)
@Controller('order-item')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrderItemsController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('all')
  @Roles(UserRole.ADMIN)
  async getAll() {
    const { items, total } = await this.ordersService.getAllOrderItems();
    return ApiResponse.ok({ total, items }, 'Get all order items successfully');
  }

  @Get('order/:orderId')
  async getByOrder(
    @Param('orderId', ParseObjectIdPipe) orderId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const items = await this.ordersService.getOrderItems(orderId, user);
    return ApiResponse.ok(
      { total: items.length, items },
      'Get order items by order successfully',
    );
  }

  @Get(':id')
  async getById(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const item = await this.ordersService.getOrderItemById(id, user);
    return ApiResponse.ok({ item }, 'Get order item successfully');
  }

  @Post('add')
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: CreateOrderItemDto) {
    const item = await this.ordersService.createOrderItem(dto);
    return ApiResponse.ok({ item }, 'Create order item successfully');
  }

  @Put('update/:id')
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateOrderItemDto,
  ) {
    const item = await this.ordersService.updateOrderItem(id, dto.quantity);
    return ApiResponse.ok({ item }, 'Update order item successfully');
  }

  @Delete('delete/:id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.ordersService.deleteOrderItem(id));
  }
}
