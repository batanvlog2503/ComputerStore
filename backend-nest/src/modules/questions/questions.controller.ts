import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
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
import { CreateQuestionDto, ReplyQuestionDto } from './dto/question.dto.js';
import { QuestionsService } from './questions.service.js';

// Express: routes/question.js (mount tại /question)
@Controller('question')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post('add')
  @UseGuards(JwtAuthGuard)
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateQuestionDto) {
    const data = await this.questionsService.create(user._id, dto.content);
    return ApiResponse.ok({ data }, 'Gửi câu hỏi thành công');
  }

  @Get('approved')
  async getApproved(@Query() query: Record<string, any>) {
    const data = await this.questionsService.getPublic(query);
    return ApiResponse.ok({ data });
  }

  // ===== admin ===== (khai báo trước ':id')
  @Get('admin/all')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getAll(@Query() query: Record<string, any>) {
    const data = await this.questionsService.getAll(query);
    return ApiResponse.ok({ data }, 'Get All Questions successfully');
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async adminGetById(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.questionsService.getById(id);
    return ApiResponse.ok({ data }, 'lấy câu hỏi thành công !');
  }

  @Patch('admin/:id/reply')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async reply(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: ReplyQuestionDto,
  ) {
    const data = await this.questionsService.reply(id, dto.admin_reply);
    return ApiResponse.ok({ data }, 'Trả lời câu hỏi thành công');
  }

  @Patch('admin/:id/hide')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async hide(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.questionsService.hide(id);
    return ApiResponse.ok({ data }, 'Ẩn câu hỏi thành công');
  }

  @Delete('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    await this.questionsService.delete(id);
    return ApiResponse.message('Xóa câu hỏi thành công');
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const data = await this.questionsService.getById(id);
    return ApiResponse.ok({ data }, 'lấy câu hỏi thành công !');
  }
}
