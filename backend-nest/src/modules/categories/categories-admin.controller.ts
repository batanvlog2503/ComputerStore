import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '../../common/api-response.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import { UserRole } from '../users/enums/user.enum.js';
import { CategoriesService } from './categories.service.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/create-category.dto.js';

// Các route /admin/category... và /admin/categories... trong routes/admin.js
@Controller('admin')
export class CategoriesAdminController {
  constructor(private readonly categoriesService: CategoriesService) {}

  // Cây danh mục: public như backend cũ (trang chủ cũng dùng)
  @Get('category/all/tree')
  async getTree() {
    const result = await this.categoriesService.getCategoryTree();
    return ApiResponse.ok(result, 'get all tree category successfully!!!');
  }

  // FE trang "Thêm linh kiện" gọi /admin/categories (backend cũ thiếu route này)
  @Get(['categories/all', 'categories'])
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async getAll(@Query('search') search = '') {
    const result = await this.categoriesService.getAllCategories(search);
    return ApiResponse.ok(result, 'Get all categories successfully');
  }

  @Post('category/add')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async create(@Body() dto: CreateCategoryDto) {
    const category = await this.categoriesService.createCategory(dto);
    return ApiResponse.ok({ category }, 'add category successfully');
  }

  @Put('category/update/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    const category = await this.categoriesService.updateCategory(id, dto);
    return ApiResponse.ok({ category }, 'update category successfully');
  }

  @Delete('category/delete/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async delete(@Param('id', ParseObjectIdPipe) id: string) {
    return ApiResponse.message(await this.categoriesService.deleteCategory(id));
  }
}
