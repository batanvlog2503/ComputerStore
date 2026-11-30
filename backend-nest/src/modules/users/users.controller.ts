import {
  Body,
  Controller,
  Get,
  Patch,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UserRole } from './enums/user.enum.js';
import { UsersService } from './users.service.js';

// Express: routes/user.js  (mount tại /user)
// Route prefix giữ nguyên như Express để FE không phải sửa URL.
@Controller('user')
@UseGuards(JwtAuthGuard, RolesGuard) // áp cho mọi route trong controller
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('all')
  @Roles(UserRole.USER, UserRole.ADMIN)
  async getAllUsers(@Query() query: Record<string, any>) {
    const result = await this.usersService.filterAllUsers(query);
    return ApiResponse.ok(result, 'Get all users successfully');
  }

  @Get('me')
  profile(@CurrentUser() user: AuthUser) {
    return ApiResponse.ok({ user }, 'Get Profile Successfully !!! ');
  }

  @Patch('me')
  async updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ) {
    const updated = await this.usersService.updateProfile(
      String(user._id),
      dto,
    );
    return ApiResponse.ok({ user: updated }, 'Update profile successfully');
  }

  @Put('update/me')
  updateProfilePut(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.updateProfile(user, dto);
  }
}
