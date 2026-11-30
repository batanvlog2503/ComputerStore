import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import { CategoriesService } from './categories.service.js';
import { UpdateCategoryDto } from './dto/create-category.dto.js';

// Express: routes/category.js (mount tại /category)
@Controller('category')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  // route tĩnh 'test' phải đứng TRƯỚC ':slug', nếu không ':slug' bắt luôn chữ "test"
  @Get('test')
  test() {
    return 'Category route is working';
  }

  @Get(':slug')
  @UseGuards(JwtAuthGuard)
  async getBySlug(@Param('slug') slug: string) {
    const category = await this.categoriesService.getCategoryBySlug(slug);
    return ApiResponse.ok(
      { category },
      'get all category by Slug successfully',
    );
  }

  // Backend cũ để public (ai cũng sửa/xoá được). Ở đây yêu cầu admin.
  @Put('update/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    const category = await this.categoriesService.updateCategory(id, dto);
    return ApiResponse.ok({ category }, 'update category successfully');
  }

  @Delete('delete/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.categoriesService.deleteCategory(id));
  }
}
