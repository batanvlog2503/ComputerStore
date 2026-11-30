import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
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
import { CartsService } from './carts.service.js';
import {
  AddCartItemDto,
  CreateCartDto,
  UpdateCartItemDto,
} from './dto/cart.dto.js';

// Express: routes/cart.js (mount tại /cart)
// Backend cũ cho MỌI user đăng nhập xem/xoá giỏ của người khác.
// Ở đây các route quản trị (all, :id, user/:userId, add, delete) yêu cầu admin.
@Controller('cart')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CartsController {
  constructor(private readonly cartsService: CartsService) {}

  @Get('all')
  @Roles(UserRole.ADMIN)
  async getAll() {
    const { carts, total } = await this.cartsService.getAllCarts();
    return ApiResponse.ok({ total, carts }, 'get all carts successfully !!!');
  }

  @Get('my-cart/all')
  async getMyCartItems(@CurrentUser() user: AuthUser) {
    const result = await this.cartsService.getMyCartItems(user._id);
    return ApiResponse.ok(result, 'Get cart items successfully');
  }

  @Get('user/:userId')
  @Roles(UserRole.ADMIN)
  async getByUser(@Param('userId', ParseObjectIdPipe) userId: string) {
    const cart = await this.cartsService.getCartByUserId(userId);
    return ApiResponse.ok({ cart }, 'get cart by user id successfully !!!');
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const cart = await this.cartsService.getCartById(id);
    return ApiResponse.ok({ cart }, 'get cart by id successfully !!!');
  }

  @Post('add')
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: CreateCartDto) {
    const cart = await this.cartsService.createCart(dto.user_id);
    return ApiResponse.ok({ cart }, 'Create cart successfully');
  }

  @Delete('delete/:id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.cartsService.deleteCart(id));
  }
}

// Express: routes/cartItem.js (mount tại /cart-item)
@Controller('cart-item')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CartItemsController {
  constructor(private readonly cartsService: CartsService) {}

  @Get('all')
  @Roles(UserRole.ADMIN)
  async getAll() {
    const { cartItems, total } = await this.cartsService.getAllCartItems();
    return ApiResponse.ok(
      { total, cartItems },
      'Get all cart items successfully',
    );
  }

  @Get('summary/:cartId')
  async summary(
    @Param('cartId', ParseObjectIdPipe) cartId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.cartsService.assertCartOwner(cartId, user);
    const summary = await this.cartsService.getCartSummary(cartId);
    return ApiResponse.ok({ summary }, 'get summary successfully !!!');
  }

  @Get(':cartId')
  async getItems(
    @Param('cartId', ParseObjectIdPipe) cartId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.cartsService.assertCartOwner(cartId, user);
    const items = await this.cartsService.getCartItems(cartId);
    return ApiResponse.ok(
      { total: items.length, items },
      'Get cart Item by cartId successfully !!!',
    );
  }

  @Post('add')
  @HttpCode(HttpStatus.OK) // Express trả 200
  async add(@CurrentUser() user: AuthUser, @Body() dto: AddCartItemDto) {
    const item = await this.cartsService.addCartItem(
      user._id,
      dto.variant_id,
      dto.quantity,
    );
    return ApiResponse.ok({ item }, 'Add cart item successfully');
  }

  @Put('update/:id')
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    const item = await this.cartsService.updateQuantity(id, dto.quantity, user);
    return ApiResponse.ok({ item }, 'Update quantity successfully');
  }

  @Delete('delete/:id')
  async delete(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return ApiResponse.message(
      await this.cartsService.deleteCartItem(id, user),
    );
  }

  @Delete('clear/:cartId')
  async clear(
    @Param('cartId', ParseObjectIdPipe) cartId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const result = await this.cartsService.clearCart(cartId, user);
    return ApiResponse.ok(result, 'Clear cart successfully !!!');
  }
}
