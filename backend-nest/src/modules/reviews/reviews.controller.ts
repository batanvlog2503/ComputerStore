import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto.js';
import { ReviewsService } from './reviews.service.js';

// Express: routes/review.js (mount tại /review) - mọi route cần đăng nhập
@Controller('review')
@UseGuards(JwtAuthGuard)
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('all')
  async getAll() {
    const result = await this.reviewsService.getAll();
    return ApiResponse.ok(result, 'Get all reviews successfully');
  }

  @Get('product/:productId')
  async getByProduct(@Param('productId', ParseObjectIdPipe) productId: string) {
    const result = await this.reviewsService.getByProduct(productId);
    return ApiResponse.ok(result, 'Get reviews successfully');
  }

  @Get(':id')
  async getById(@Param('id', ParseObjectIdPipe) id: string) {
    const review = await this.reviewsService.getById(id);
    return ApiResponse.ok({ review }, 'Get review successfully');
  }

  @Post('add')
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    const review = await this.reviewsService.create(user._id, dto);
    return ApiResponse.ok({ review }, 'Create review successfully');
  }

  @Put('update/:id')
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateReviewDto,
    @CurrentUser() user: AuthUser,
  ) {
    const review = await this.reviewsService.update(id, dto, user);
    return ApiResponse.ok({ review }, 'Update review successfully');
  }

  @Delete('delete/:id')
  async delete(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    return ApiResponse.message(await this.reviewsService.delete(id, user));
  }
}
