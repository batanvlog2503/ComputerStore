import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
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
import { ContactMessagesService } from './contact-messages.service.js';
import {
  CreateContactMessageDto,
  UpdateContactStatusDto,
} from './dto/contact-message.dto.js';

// Express: routes/contactMessage.js (mount tại /contact)
// Backend cũ cho cả role "user" xem/xoá tin nhắn của người khác => ở đây chỉ admin.
@Controller('contact/contact-message')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ContactMessagesController {
  constructor(private readonly contactService: ContactMessagesService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  async getAll() {
    const data = await this.contactService.findAll();
    return ApiResponse.ok({ data }, 'Get data successfully');
  }

  @Post('add')
  @Roles(UserRole.USER)
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateContactMessageDto,
  ) {
    const data = await this.contactService.create(user?._id ?? null, dto);
    return ApiResponse.ok({ data }, 'Gửi liên hệ thành công');
  }

  @Get(':id')
  @Roles(UserRole.ADMIN)
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.contactService.findById(id);
    return ApiResponse.ok({ data }, 'Get data by id successfully');
  }

  @Patch(':id/status')
  @Roles(UserRole.ADMIN)
  async updateStatus(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateContactStatusDto,
  ) {
    const data = await this.contactService.updateStatus(id, dto.status);
    return ApiResponse.ok({ data }, 'Cập nhật trạng thái thành công');
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    await this.contactService.delete(id);
    return ApiResponse.message('Xóa tin nhắn thành công');
  }
}
