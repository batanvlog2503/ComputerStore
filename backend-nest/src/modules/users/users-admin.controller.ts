import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { AdminCreateUserDto } from './dto/admin-create-user.dto.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UpdateUserStatusDto } from './dto/update-user-status.dto.js';
import { UserRole } from './enums/user.enum.js';
import { UsersService } from './users.service.js';

// Các route /admin/... về user (Express để chung trong routes/admin.js).
// Nest tách theo module: module nào sở hữu dữ liệu thì giữ route admin của nó.
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN) // @Roles đặt ở class => áp cho mọi route bên dưới
export class UsersAdminController {
  constructor(private readonly usersService: UsersService) {}

  @Get('all-users')
  async getAllUsers(@Query() query: Record<string, any>) {
    const result = await this.usersService.filterAllUsers(query);
    return ApiResponse.ok(result, 'Get all users successfully');
  }

  @Get('users/stats')
  async getUserStats() {
    const data = await this.usersService.getUserStats();
    return ApiResponse.ok({ data }, 'Get user statistics successfully');
  }

  @Post('add/users')
  async adminAddUser(@Body() dto: AdminCreateUserDto) {
    const user = await this.usersService.adminAddUser(dto);
    return ApiResponse.ok({ user }, 'Add user successfully');
  }

  @Patch('users/:id/status')
  async updateUserStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateUserStatusDto,
  ) {
    const user = await this.usersService.updateUserStatus(id, dto.status);
    return ApiResponse.ok(
      { user },
      'Cập nhật trạng thái người dùng thành công',
    );
  }

  @Patch('users/update/:id')
  async updateUser(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateProfileDto,
  ) {
    const user = await this.usersService.updateUser(id, dto);
    return ApiResponse.ok({ user }, 'Cập nhật người dùng thành công');
  }
}
