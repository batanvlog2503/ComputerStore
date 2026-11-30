import {
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { Roles } from '../../decorators/roles.decorators.js';
import {
  JwtAuthGuard,
  OptionalJwtAuthGuard,
} from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UserRole } from '../users/enums/user.enum.js';
import { WishlistsService } from './wishlists.service.js';

// Express: routes/wishlist.js (mount tại /wishlist)
@Controller('wishlist')
export class WishlistsController {
  constructor(private readonly wishlistsService: WishlistsService) {}

  @Post('add/:productId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async add(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseObjectIdPipe) productId: string,
  ) {
    const wishlist = await this.wishlistsService.add(user._id, productId);
    return ApiResponse.ok({ wishlist }, 'Đã thêm vào danh sách yêu thích');
  }

  @Delete('remove/:productId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseObjectIdPipe) productId: string,
  ) {
    await this.wishlistsService.remove(user._id, productId);
    return ApiResponse.message('Đã bỏ khỏi danh sách yêu thích');
  }

  // Backend cũ không gắn auth nhưng lại đọc req.user => khách chưa đăng nhập bị lỗi 500.
  // OptionalJwtAuthGuard: có token thì kiểm tra, không có thì trả false.
  @Get('check/:productId')
  @UseGuards(OptionalJwtAuthGuard)
  async check(
    @CurrentUser() user: AuthUser | undefined,
    @Param('productId', ParseObjectIdPipe) productId: string,
  ) {
    const isWishlisted = await this.wishlistsService.isWishlisted(
      user?._id,
      productId,
    );
    return ApiResponse.ok({ isWishlisted });
  }

  @Get('all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.USER)
  async getAll(@CurrentUser() user: AuthUser) {
    const wishlists = await this.wishlistsService.getAll(user._id);
    return ApiResponse.ok({ wishlists }, 'Get Wishlist Successfully !!!');
  }
}
