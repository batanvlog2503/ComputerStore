import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { AddressesService } from './addresses.service.js';
import { CreateAddressDto } from './dto/create-address.dto.js';

// Express: routes/address.js  - mọi route cần role "user"
@Controller('address')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.USER)
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  // Backend cũ trả địa chỉ của TẤT CẢ user (lỗi lộ dữ liệu).
  // Ở đây chỉ trả địa chỉ của chính user, response giữ nguyên key "addresses".
  @Get('all')
  async getAllAddresses(@CurrentUser() user: AuthUser) {
    const addresses = await this.addressesService.findMyAddresses(
      String(user._id),
    );
    return ApiResponse.ok({ addresses }, 'Get all addresses successfully');
  }

  @Get('my-address')
  async getMyAddress(@CurrentUser() user: AuthUser) {
    const addresses = await this.addressesService.findMyAddresses(
      String(user._id),
    );
    return ApiResponse.ok({ addresses }, 'Get my addresses successfully');
  }

  @Post('add')
  async addAddress(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateAddressDto,
  ) {
    const address = await this.addressesService.addAddress(
      String(user._id),
      dto,
    );
    return ApiResponse.ok({ address }, 'Add address successfully');
  }

  @Delete('delete/:id')
  async deleteAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return ApiResponse.message(
      await this.addressesService.deleteAddress(String(user._id), id),
    );
  }

  @Patch(':id/default')
  async setDefault(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    const address = await this.addressesService.setDefaultAddress(
      String(user._id),
      id,
    );
    return ApiResponse.ok({ address }, 'Set default address successfully');
  }

  @Put('update/:id')
  async updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: CreateAddressDto,
  ) {
    const address = await this.addressesService.updateAddress(
      String(user._id),
      id,
      dto,
    );
    return ApiResponse.ok({ address }, 'Update address successfully');
  }
}
