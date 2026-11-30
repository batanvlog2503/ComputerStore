import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiResponse } from '../../common/api-response.js';
import {
  imageUploadOptions,
  randomProductName,
} from '../../common/upload/image-upload.options.js';
import { CurrentUser } from '../../decorators/current-user.decorator.js';
import { Roles } from '../../decorators/roles.decorators.js';
import { JwtAuthGuard } from '../../guard/jwt-auth.guard.js';
import { RolesGuard } from '../../guard/role.guard.js';
import { ParseObjectIdPipe } from '../../pipes/parse-object-id.pipe.js';
import type { AuthUser } from '../auth/auth.interface.js';
import { UserRole } from '../users/enums/user.enum.js';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto.js';
import { ProductsService } from './products.service.js';

// /admin/products/... trong routes/admin.js
@Controller('admin/products')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class ProductsAdminController {
  constructor(private readonly productsService: ProductsService) {}

  @Get('all')
  async getAll(@Query() query: Record<string, any>) {
    const data = await this.productsService.adminGetProducts(query);
    return ApiResponse.ok({ data }, 'Lấy danh sách sản phẩm thành công');
  }

  @Get('all/stats')
  async getStats() {
    const data = await this.productsService.getProductStats();
    return ApiResponse.ok({ data }, 'Lấy thống kê sản phẩm thành công');
  }

  // FormData: field file phải tên "images" (giống fd.append("images") ở FE)
  @Post('add')
  @UseInterceptors(
    FilesInterceptor(
      'images',
      10,
      imageUploadOptions('product', randomProductName),
    ),
  )
  async create(
    @Body() dto: CreateProductDto,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    const data = await this.productsService.createProduct(dto, files);
    return ApiResponse.ok({ data }, 'Tạo sản phẩm thành công');
  }

  @Put('update/:productId')
  async update(
    @Param('productId', ParseObjectIdPipe) productId: string,
    @Body() dto: UpdateProductDto,
  ) {
    const product = await this.productsService.updateProduct(productId, dto);
    return ApiResponse.ok({ product }, 'Update product successfully');
  }

  @Delete(':id/soft-delete')
  async softDelete(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const data = await this.productsService.softDelete(id, user._id);
    return ApiResponse.ok({ data }, 'Xóa sản phẩm thành công');
  }

  @Get(':productId')
  async getDetail(@Param('productId', ParseObjectIdPipe) productId: string) {
    const data = await this.productsService.adminGetProductDetail(productId);
    return ApiResponse.ok({ data }, 'Lấy chi tiết sản phẩm thành công');
  }
}
